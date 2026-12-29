import { z } from "zod";
import { hashIp } from "@/lib/crypto";
import { prisma } from "@/lib/db";
import { HttpError, clientIp, json, route } from "@/lib/http";
import { enforceRateLimit } from "@/lib/rate-limit";
import { findPlayableGame } from "@/lib/games/server";

const schema = z.object({
  slug: z.string().regex(/^[a-z0-9-]{1,80}$/),
  reason: z.enum(["BROKEN", "INAPPROPRIATE", "ADS", "COPYRIGHT", "OTHER"]),
  message: z.string().trim().max(1000, "Please keep it under 1000 characters.").optional().transform((v) => v || undefined),
  email: z.string().trim().max(200).email("Please enter a valid email address, or leave it empty.").optional().or(z.literal("")).transform((v) => v || undefined),
});

/** A visitor reports a problem with a game. Admins see reports in the games admin. */
export const POST = route(async (req: Request) => {
  const who = hashIp(await clientIp());
  await enforceRateLimit(`game-report:${who}`, 5, 3600);
  const d = schema.parse(await req.json().catch(() => null));
  const game = await findPlayableGame(d.slug);
  if (!game) throw new HttpError(404, "Game not found.");
  await prisma.gameReport.create({ data: { gameId: game.id, reason: d.reason, message: d.message, email: d.email, reporterHash: who } });
  return json({ ok: true });
});
