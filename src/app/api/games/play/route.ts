import { z } from "zod";
import { hashIp } from "@/lib/crypto";
import { prisma } from "@/lib/db";
import { clientIp, json, route, userAgent } from "@/lib/http";
import { rateLimit } from "@/lib/rate-limit";
import { BOT_UA, findPlayableGame, istDay } from "@/lib/games/server";

const slug = z.string().regex(/^[a-z0-9-]{1,80}$/);
const schema = z.discriminatedUnion("event", [
  z.object({ event: z.literal("start"), slug }),
  // Sent with navigator.sendBeacon when the player leaves the page.
  z.object({ event: z.literal("time"), slug, seconds: z.number().int().min(1).max(4 * 3600) }),
]);

/**
 * Counts plays and time played per game per day (for Trending, Most played and the admin stats).
 * Anonymous: no cookie, no stored IP. One play per network per game per 10 minutes.
 */
export const POST = route(async (req: Request) => {
  const ua = (await userAgent()) || "";
  if (!ua || BOT_UA.test(ua)) return json({ ok: true });
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return json({ ok: false }, 400);
  const d = parsed.data;
  const who = hashIp(await clientIp()) ?? "unknown";
  const limit = d.event === "start" ? await rateLimit(`game-play:${who}:${d.slug}`, 1, 600) : await rateLimit(`game-time:${who}:${d.slug}`, 30, 3600);
  if (!limit.allowed) return json({ ok: true });
  const game = await findPlayableGame(d.slug);
  if (!game) return json({ ok: false }, 404);

  const day = istDay();
  if (d.event === "start") {
    await prisma.$transaction([
      prisma.game.update({ where: { id: game.id }, data: { playCount: { increment: 1 } } }),
      prisma.gameStatDaily.upsert({ where: { gameId_day: { gameId: game.id, day } }, create: { gameId: game.id, day, plays: 1 }, update: { plays: { increment: 1 } } }),
    ]);
  } else {
    await prisma.gameStatDaily.upsert({ where: { gameId_day: { gameId: game.id, day } }, create: { gameId: game.id, day, seconds: d.seconds }, update: { seconds: { increment: d.seconds } } });
  }
  return json({ ok: true });
});
