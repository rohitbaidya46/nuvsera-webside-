import "server-only";
import { unstable_cache } from "next/cache";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { GAME_CATEGORIES, type GameCardData } from "./catalog";

// Database reads for the Nuvsera Games portal. Results are cached for 5 minutes (tag "games");
// the admin and the feed importer call revalidateTag("games") after changing games.

/** Placeholder SAMPLE games appear only when GAMES_SHOW_SAMPLES=true (local development).
 *  The flag is passed into every cached function, so it is part of the cache key. */
const showSamples = () => process.env.GAMES_SHOW_SAMPLES === "true";

function visible(): Prisma.GameWhereInput {
  return { status: "PUBLISHED", ...(showSamples() ? {} : { source: { not: "SAMPLE" } }) };
}

const cardSelect = {
  slug: true, title: true, description: true, thumbnailUrl: true, previewVideoUrl: true, source: true, mobile: true,
  likeCount: true, dislikeCount: true, playCount: true,
  primaryCategory: { select: { slug: true, name: true } },
} satisfies Prisma.GameSelect;

type CardRow = Prisma.GameGetPayload<{ select: typeof cardSelect }>;

function toCard(g: CardRow): GameCardData {
  return {
    slug: g.slug,
    title: g.title,
    description: g.description,
    category: g.primaryCategory?.slug ?? "casual",
    categoryName: g.primaryCategory?.name ?? "Casual",
    thumbnailUrl: g.thumbnailUrl,
    previewVideoUrl: g.previewVideoUrl,
    original: g.source === "ORIGINAL",
    sample: g.source === "SAMPLE",
    mobile: g.mobile,
    likes: g.likeCount,
    dislikes: g.dislikeCount,
    plays: g.playCount,
  };
}

async function list(where: Prisma.GameWhereInput, orderBy: Prisma.GameOrderByWithRelationInput[], take: number) {
  const rows = await prisma.game.findMany({ where: { AND: [visible(), where] }, orderBy, take, select: cardSelect });
  return rows.map(toCard);
}

/** Admin-pinned games first, then the most played over the last 7 days. */
async function trending(take: number) {
  const since = new Date(Date.now() - 7 * 86400000);
  const [pinned, recent] = await Promise.all([
    list({ trending: true }, [{ playCount: "desc" }], take),
    prisma.gameStatDaily.groupBy({ by: ["gameId"], where: { day: { gte: since } }, _sum: { plays: true }, orderBy: { _sum: { plays: "desc" } }, take: take * 2 }),
  ]);
  const rows = await prisma.game.findMany({ where: { AND: [visible(), { id: { in: recent.map((r) => r.gameId) } }] }, select: { id: true, ...cardSelect } });
  const byId = new Map(rows.map((r) => [r.id, toCard(r)]));
  const ranked = recent.map((r) => byId.get(r.gameId)).filter((g): g is GameCardData => !!g);
  const seen = new Set<string>();
  return [...pinned, ...ranked].filter((g) => !seen.has(g.slug) && seen.add(g.slug)).slice(0, take);
}

export type CategoryChip = { slug: string; name: string; icon: string; count: number };

async function categories(): Promise<CategoryChip[]> {
  const rows = await prisma.gameCategory.findMany({
    where: { visible: true },
    orderBy: { order: "asc" },
    select: { slug: true, name: true, icon: true, _count: { select: { games: { where: { game: visible() } } } } },
  });
  return rows.map((c) => ({ slug: c.slug, name: c.name, icon: c.icon, count: c._count.games }));
}

export type GamesHome = {
  featured: GameCardData[];
  originals: GameCardData[];
  newest: GameCardData[];
  trending: GameCardData[];
  mostPlayed: GameCardData[];
  all: GameCardData[];
  categories: CategoryChip[];
  total: number;
};

const EMPTY: GamesHome = {
  featured: [], originals: [], newest: [], trending: [], mostPlayed: [], all: [], total: 0,
  categories: GAME_CATEGORIES.map((c) => ({ slug: c.slug, name: c.name, icon: c.icon, count: 0 })),
};

async function loadHome(_samples: boolean): Promise<GamesHome> {
  const [featured, originals, newest, trend, mostPlayed, all, cats, total] = await Promise.all([
    list({ featured: true }, [{ featuredRank: "asc" }, { playCount: "desc" }], 6),
    list({ source: "ORIGINAL" }, [{ featuredRank: "asc" }, { releasedAt: "desc" }], 12),
    list({}, [{ releasedAt: { sort: "desc", nulls: "last" } }, { createdAt: "desc" }], 12),
    trending(12),
    list({}, [{ playCount: "desc" }], 12),
    list({}, [{ featured: "desc" }, { playCount: "desc" }], 60),
    categories(),
    prisma.game.count({ where: visible() }),
  ]);
  return { featured, originals, newest, trending: trend, mostPlayed, all, categories: cats, total };
}

const cachedHome = unstable_cache(loadHome, ["games-home"], { revalidate: 300, tags: ["games"] });

/** Everything the /games home page shows. Falls back to empty rows if the database is unreachable. */
export async function getGamesHome(): Promise<GamesHome> {
  try {
    return await cachedHome(showSamples());
  } catch (e) {
    console.error("[games] home query failed", e);
    return EMPTY;
  }
}

export type CategorySort = "popular" | "new" | "top";

export type CategoryPageData = {
  category: { slug: string; name: string; icon: string; description: string | null; seoTitle: string | null; seoDescription: string | null; kids: boolean };
  games: GameCardData[];
  categories: CategoryChip[];
};

const SORTS: Record<CategorySort, Prisma.GameOrderByWithRelationInput[]> = {
  popular: [{ playCount: "desc" }],
  new: [{ releasedAt: { sort: "desc", nulls: "last" } }, { createdAt: "desc" }],
  top: [{ likeCount: "desc" }, { playCount: "desc" }],
};

const cachedCategory = unstable_cache(
  async (slug: string, sort: CategorySort, _samples: boolean): Promise<CategoryPageData | null> => {
    const category = await prisma.gameCategory.findFirst({
      where: { slug, visible: true },
      select: { slug: true, name: true, icon: true, description: true, seoTitle: true, seoDescription: true, kids: true },
    });
    if (!category) return null;
    const [games, cats] = await Promise.all([list({ categories: { some: { category: { slug } } } }, SORTS[sort], 120), categories()]);
    if (sort === "top") games.sort((a, b) => b.likes / Math.max(1, b.likes + b.dislikes) - a.likes / Math.max(1, a.likes + a.dislikes));
    return { category, games, categories: cats };
  },
  ["games-category"],
  { revalidate: 300, tags: ["games"] },
);

/** A category page: the category and its games in the chosen order. null if there is no such category. */
export async function getCategoryPage(slug: string, sort: CategorySort): Promise<CategoryPageData | null> {
  try {
    return await cachedCategory(slug, sort, showSamples());
  } catch (e) {
    console.error("[games] category query failed", e);
    return null;
  }
}

/** Where a game is played, for the game route. Originals only, until the game page with the network player is built. */
export async function getGameRoute(slug: string) {
  try {
    return await prisma.game.findFirst({
      where: { AND: [visible(), { slug }] },
      select: { slug: true, source: true, playUrl: true, primaryCategory: { select: { slug: true } } },
    });
  } catch (e) {
    console.error("[games] game lookup failed", e);
    return null;
  }
}
