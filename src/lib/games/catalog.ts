// Fixed data for the Nuvsera Games portal: categories, the Nuvsera Originals and URL helpers.
// Pure data (no React, no database): used by the seed script, the pages and the admin.

export const GAMES_BRAND = "Nuvsera Games";

export type CategorySeed = { slug: string; name: string; icon: string; kids?: boolean; description: string };

/** The categories shown as chips on /games, in this order. icon = key in components/games/icons.tsx. */
export const GAME_CATEGORIES: CategorySeed[] = [
  { slug: "racing", name: "Racing", icon: "flag", description: "Free racing games: speed through cities, tracks and traffic." },
  { slug: "car", name: "Car", icon: "car", description: "Free car games: drive, drift, park and race in your browser." },
  { slug: "action", name: "Action", icon: "swords", description: "Free action games full of fast moves, battles and boss fights." },
  { slug: "shooting", name: "Shooting", icon: "crosshair", description: "Free shooting games: aim, fire and take cover." },
  { slug: "puzzle", name: "Puzzle", icon: "puzzle", description: "Free puzzle games that train your brain: match, sort and solve." },
  { slug: "sports", name: "Sports", icon: "trophy", description: "Free sports games: football, cricket, basketball and more." },
  { slug: "3d", name: "3D", icon: "box", description: "Free 3D games that run right in your browser." },
  { slug: "2-player", name: "2 Player", icon: "users", description: "Free 2 player games: play with a friend on the same screen." },
  { slug: "multiplayer", name: "Multiplayer", icon: "globe", description: "Free multiplayer games: play online with friends and other players." },
  { slug: "kids", name: "Kids", icon: "smile", kids: true, description: "Free, child-friendly games for younger players." },
  { slug: "io", name: "Io Games", icon: "circle-dot", description: "Free .io games: simple to learn, played online against others." },
  { slug: "adventure", name: "Adventure", icon: "compass", description: "Free adventure games: explore, discover and complete quests." },
  { slug: "strategy", name: "Strategy", icon: "brain", description: "Free strategy games: plan, build and outsmart your opponents." },
  { slug: "casual", name: "Casual", icon: "sparkles", description: "Free casual games for a quick break." },
];

export type ControlRow = { keys: string; action: string };

/** A game as it is shown on the site (cards, carousel, rows). */
export type GameCardData = {
  slug: string;
  title: string;
  description: string;
  category: string; // primary category slug
  categoryName: string;
  thumbnailUrl: string | null;
  previewVideoUrl: string | null;
  original: boolean;
  sample: boolean;
  mobile: boolean;
  likes: number;
  dislikes: number;
  plays: number;
};

/** Clean game URL: /games/<primary category>/<slug>, e.g. /games/racing/neon-rush. */
export function gameHref(g: { slug: string; category: string }) {
  return `/games/${g.category || "casual"}/${g.slug}`;
}

export function categoryHref(slug: string) {
  return `/games/category/${slug}`;
}

/** Share of likes, as a whole percentage; null until a game has a few votes. */
export function ratingPercent(likes: number, dislikes: number) {
  const n = likes + dislikes;
  return n < 5 ? null : Math.round((likes / n) * 100);
}

export function compactNumber(n: number) {
  return new Intl.NumberFormat("en-IN", { notation: "compact", maximumFractionDigits: 1 }).format(n);
}
