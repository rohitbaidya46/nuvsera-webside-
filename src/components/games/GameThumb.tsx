import { GAME_CATEGORIES } from "@/lib/games/catalog";
import { CategoryIcon } from "./icons";

// Placeholder art for games without a thumbnail (sample data, or a feed entry missing its image).
const PALETTES = [
  ["#1b2a6b", "#3d6bff"], ["#4a1d5c", "#c13ec9"], ["#0f4a4a", "#1fbfa5"], ["#5c2a0f", "#f08a24"],
  ["#103a1f", "#4cc26a"], ["#5a1020", "#ff4f6d"], ["#2b2b55", "#8f7bff"], ["#3b2a07", "#e3a93b"],
];

function hash(s: string) {
  let h = 0;
  for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return h;
}

/** A game's picture: the real thumbnail when there is one, otherwise generated gradient art. Decorative (alt=""). */
export function GameThumb({ slug, title, category, src, priority = false, className = "" }: {
  slug: string; title: string; category: string; src: string | null; priority?: boolean; className?: string;
}) {
  if (src) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={src} alt="" loading={priority ? "eager" : "lazy"} fetchPriority={priority ? "high" : "auto"} decoding="async"
        className={`h-full w-full object-cover ${className}`} />
    );
  }
  const [a, b] = PALETTES[hash(slug) % PALETTES.length];
  const icon = GAME_CATEGORIES.find((c) => c.slug === category)?.icon ?? "gamepad";
  return (
    <div className={`relative flex h-full w-full items-center justify-center overflow-hidden ${className}`} style={{ background: `linear-gradient(135deg, ${a}, ${b})` }} aria-hidden>
      <CategoryIcon name={icon} className="absolute -right-4 -bottom-4 h-2/3 w-2/3 text-white/15" />
      <span className="relative px-3 text-center font-display text-lg leading-tight tracking-[0.06em] text-white drop-shadow sm:text-xl">{title}</span>
    </div>
  );
}
