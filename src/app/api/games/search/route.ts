import { NextResponse } from "next/server";
import { findGames, matchingCategories } from "@/lib/games/queries";

/**
 * Instant search for the games portal: GET /api/games/search?q=neon&limit=8
 * Read-only and served from memory, so it isn't rate limited; browsers and the CDN may cache it for a minute.
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const q = (url.searchParams.get("q") || "").slice(0, 80);
  const limit = Math.min(48, Math.max(1, Number(url.searchParams.get("limit")) || 48));
  const { games, total } = await findGames(q, limit);
  return NextResponse.json(
    { q, total, games, categories: matchingCategories(q) },
    { headers: { "Cache-Control": "public, max-age=60, s-maxage=60" } },
  );
}
