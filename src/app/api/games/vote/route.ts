import { z } from "zod";
import { hashIp } from "@/lib/crypto";
import { prisma } from "@/lib/db";
import { HttpError, clientIp, json, route } from "@/lib/http";
import { enforceRateLimit } from "@/lib/rate-limit";
import { findPlayableGame, voterHash } from "@/lib/games/server";

const schema = z.object({ slug: z.string().regex(/^[a-z0-9-]{1,80}$/), value: z.union([z.literal(1), z.literal(-1), z.literal(0)]) });

/** Like (1), dislike (-1) or take back (0) this browser's vote for a game. Returns the new totals. */
export const POST = route(async (req: Request) => {
  await enforceRateLimit(`game-vote:${hashIp(await clientIp())}`, 40, 600);
  const { slug, value } = schema.parse(await req.json().catch(() => null));
  const game = await findPlayableGame(slug);
  if (!game) throw new HttpError(404, "Game not found.");
  const voter = await voterHash();

  const result = await prisma.$transaction(async (tx) => {
    const prev = await tx.gameVote.findUnique({ where: { gameId_voterHash: { gameId: game.id, voterHash: voter } }, select: { value: true } });
    const old = prev?.value ?? 0;
    if (old === value) return tx.game.findUniqueOrThrow({ where: { id: game.id }, select: { likeCount: true, dislikeCount: true } });
    if (value === 0) await tx.gameVote.delete({ where: { gameId_voterHash: { gameId: game.id, voterHash: voter } } });
    else await tx.gameVote.upsert({ where: { gameId_voterHash: { gameId: game.id, voterHash: voter } }, create: { gameId: game.id, voterHash: voter, value }, update: { value } });
    const likes = (value === 1 ? 1 : 0) - (old === 1 ? 1 : 0);
    const dislikes = (value === -1 ? 1 : 0) - (old === -1 ? 1 : 0);
    return tx.game.update({ where: { id: game.id }, data: { likeCount: { increment: likes }, dislikeCount: { increment: dislikes } }, select: { likeCount: true, dislikeCount: true } });
  });
  return json({ ok: true, value, likes: result.likeCount, dislikes: result.dislikeCount });
});
