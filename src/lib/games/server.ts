import "server-only";
import { createHmac } from "node:crypto";
import { cookies } from "next/headers";
import { prisma } from "@/lib/db";
import { env } from "@/lib/env";
import { randomToken } from "@/lib/crypto";

// Helpers shared by the games API routes (votes, plays, reports).

export const BOT_UA = /bot|crawl|spider|slurp|preview|headless|lighthouse|pagespeed|monitor|curl|wget|python|axios|node-fetch/i;

/** Today's date in IST as a UTC-midnight Date (matches a PostgreSQL DATE column). */
export function istDay() {
  const d = new Date(Date.now() + 330 * 60000);
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
}

/** A published game that visitors may interact with (sample games only when they are shown). */
export async function findPlayableGame(slug: string) {
  const samples = process.env.GAMES_SHOW_SAMPLES === "true";
  return prisma.game.findFirst({
    where: { slug, status: "PUBLISHED", ...(samples ? {} : { source: { not: "SAMPLE" } }) },
    select: { id: true, likeCount: true, dislikeCount: true },
  });
}

const VOTER_COOKIE = "nv_vid";

/**
 * Anonymous voter id: a random value in an httpOnly cookie, set only when someone votes, so each browser
 * gets one like or dislike per game. Only an HMAC of it is stored; it is not linked to any person.
 */
export async function voterHash() {
  const jar = await cookies();
  let id = jar.get(VOTER_COOKIE)?.value;
  if (!id || !/^[A-Za-z0-9_-]{20,64}$/.test(id)) {
    id = randomToken(18);
    jar.set(VOTER_COOKIE, id, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/api/games", maxAge: 60 * 60 * 24 * 365 });
  }
  return createHmac("sha256", env.appSecret).update(`vote|${id}`).digest("hex").slice(0, 40);
}
