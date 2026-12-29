import "server-only";
import { unstable_cache } from "next/cache";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { GAME_CATEGORIES, type GameCardData } from "./catalog";
import { editDistance, prepare, searchGames, tokens, type SearchEntry, type SearchResult } from "./search";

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

export type GameDetail = GameCardData & {
  id: string;
  source: "ORIGINAL" | "GAMEDISTRIBUTION" | "GAMEPIX" | "GAMEMONETIZE" | "SAMPLE";
  instructions: string | null;
  controls: { keys: string; action: string }[];
  developer: string | null;
  embedUrl: string | null;
  playUrl: string | null;
  orientation: "ANY" | "LANDSCAPE" | "PORTRAIT";
  width: number | null;
  height: number | null;
  releasedAt: string | null; // ISO date
  tags: string[];
  seoTitle: string | null;
  seoDescription: string | null;
  faqs: { q: string; a: string }[];
  categories: { slug: string; name: string }[];
  kids: boolean;
};

export type GamePageData = { game: GameDetail; similar: GameCardData[]; moreFromCategory: GameCardData[] };

function asControls(v: unknown) {
  return Array.isArray(v) ? v.filter((r): r is { keys: string; action: string } => !!r && typeof r.keys === "string" && typeof r.action === "string").slice(0, 20) : [];
}
function asFaqs(v: unknown) {
  return Array.isArray(v) ? v.filter((r): r is { q: string; a: string } => !!r && typeof r.q === "string" && typeof r.a === "string").slice(0, 10) : [];
}

const cachedGame = unstable_cache(
  async (slug: string, _samples: boolean): Promise<GamePageData | null> => {
    const g = await prisma.game.findFirst({
      where: { AND: [visible(), { slug }] },
      select: {
        ...cardSelect, id: true, instructions: true, controls: true, developer: true, embedUrl: true, playUrl: true, orientation: true,
        width: true, height: true, releasedAt: true, tags: true, seoTitle: true, seoDescription: true, faqs: true,
        categories: { select: { category: { select: { slug: true, name: true, kids: true, order: true } } } },
      },
    });
    if (!g) return null;
    const cats = g.categories.map((c) => c.category).sort((a, b) => a.order - b.order);
    const card = toCard(g);
    const game: GameDetail = {
      ...card, id: g.id, source: g.source, instructions: g.instructions, controls: asControls(g.controls), developer: g.developer,
      embedUrl: g.embedUrl, playUrl: g.playUrl, orientation: g.orientation, width: g.width, height: g.height,
      releasedAt: g.releasedAt ? g.releasedAt.toISOString().slice(0, 10) : null, tags: g.tags, seoTitle: g.seoTitle,
      seoDescription: g.seoDescription, faqs: asFaqs(g.faqs), categories: cats.map(({ slug, name }) => ({ slug, name })),
      kids: cats.some((c) => c.kids),
    };
    const others = cats.map((c) => c.slug).filter((s) => s !== card.category);
    const [moreFromCategory, similarRaw] = await Promise.all([
      list({ id: { not: g.id }, primaryCategory: { slug: card.category } }, [{ playCount: "desc" }], 12),
      others.length
        ? list({ id: { not: g.id }, categories: { some: { category: { slug: { in: others } } } } }, [{ playCount: "desc" }], 18)
        : Promise.resolve([]),
    ]);
    const inMore = new Set(moreFromCategory.map((x) => x.slug));
    const similar = similarRaw.filter((x) => !inMore.has(x.slug)).slice(0, 12);
    return { game, similar: similar.length ? similar : moreFromCategory.slice(0, 6), moreFromCategory };
  },
  ["games-page"],
  { revalidate: 300, tags: ["games"] },
);

/** Everything the game page shows, or null if the game doesn't exist or isn't published. */
export async function getGamePage(slug: string): Promise<GamePageData | null> {
  try {
    return await cachedGame(slug, showSamples());
  } catch (e) {
    console.error("[games] game query failed", e);
    return null;
  }
}

// ---------------------------------------------------------------------------------------------
// Search. The list of searchable games is small (a few hundred bytes per game), so it is loaded
// once, kept in this server process's memory for 2 minutes, and searched there with typo tolerance.

type Prepared = ReturnType<typeof prepare>;
let searchMemo: { at: number; samples: boolean; index: Prepared; popular: GameCardData[] } | null = null;

async function loadSearchIndex() {
  const rows = await prisma.game.findMany({
    where: visible(),
    orderBy: { playCount: "desc" },
    take: 10000,
    select: {
      ...cardSelect, tags: true, developer: true, releasedAt: true, createdAt: true,
      categories: { select: { category: { select: { name: true } } } },
    },
  });
  const entries: SearchEntry[] = rows.map((g) => ({
    ...toCard(g),
    description: "", // not shown on cards; keeps the index small
    terms: [...g.categories.map((c) => c.category.name), ...g.tags, g.developer ?? ""].join(" "),
    releasedAt: (g.releasedAt ?? g.createdAt).getTime(),
  }));
  return { index: prepare(entries), popular: entries.slice(0, 12).map(({ terms: _t, releasedAt: _r, ...card }) => card) };
}

/** Searches published games. `popular` is for the "nothing found" state. */
export async function findGames(query: string, limit = 48): Promise<SearchResult & { popular: GameCardData[] }> {
  try {
    const samples = showSamples();
    if (!searchMemo || searchMemo.samples !== samples || Date.now() - searchMemo.at > 120_000) {
      searchMemo = { at: Date.now(), samples, ...(await loadSearchIndex()) };
    }
    return { ...searchGames(searchMemo.index, query, limit), popular: searchMemo.popular };
  } catch (e) {
    console.error("[games] search failed", e);
    return { games: [], total: 0, popular: [] };
  }
}

/** Categories whose name matches the query, shown as shortcuts above the results. */
export function matchingCategories(query: string) {
  const q = tokens(query).join(" ");
  if (q.length < 2) return [];
  return GAME_CATEGORIES.filter((c) => {
    const n = tokens(c.name).join(" ");
    return n.startsWith(q) || q.startsWith(n) || (q.length >= 4 && editDistance(q, n, 1) <= 1);
  }).map(({ slug, name, icon }) => ({ slug, name, icon }));
}
