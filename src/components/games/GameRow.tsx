import Link from "next/link";
import { ArrowRight } from "lucide-react";
import type { GameCardData } from "@/lib/games/catalog";
import { GameCard } from "./GameCard";

/** A titled row of games that scrolls sideways on small screens and wraps into a grid on large ones. */
export function GameRow({ id, title, intro, games, moreHref, moreLabel = "See all", layout = "scroll" }: {
  id: string; title: string; intro?: string; games: GameCardData[]; moreHref?: string; moreLabel?: string; layout?: "scroll" | "grid";
}) {
  if (!games.length) return null;
  return (
    <section aria-labelledby={id} className="mt-12 first:mt-0">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h2 id={id} className="font-display text-xl tracking-[0.06em] text-ivory sm:text-2xl">{title}</h2>
          {intro && <p className="mt-1 text-sm text-muted">{intro}</p>}
        </div>
        {moreHref && (
          <Link href={moreHref} className="inline-flex flex-none items-center gap-1 text-sm font-semibold text-gold hover:underline">
            {moreLabel} <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
        )}
      </div>
      <ul className={layout === "grid"
        ? "mt-5 grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6"
        : "-mx-5 mt-5 flex snap-x snap-mandatory gap-4 overflow-x-auto px-5 pb-3 [scrollbar-width:thin] sm:-mx-0 sm:px-0"}>
        {games.map((g) => (
          <li key={g.slug} className={layout === "grid" ? "" : "w-[44%] flex-none snap-start sm:w-[30%] md:w-[23%] lg:w-[18.5%] xl:w-[15.5%]"}>
            <GameCard game={g} />
          </li>
        ))}
      </ul>
    </section>
  );
}
