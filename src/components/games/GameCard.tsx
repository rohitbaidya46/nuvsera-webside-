import Link from "next/link";
import { Smartphone, ThumbsUp } from "lucide-react";
import { gameHref, ratingPercent, type GameCardData } from "@/lib/games/catalog";
import { GameThumb } from "./GameThumb";
import { HoverPreview } from "./HoverPreview";

/** A game tile: thumbnail (with hover preview clip), title, rating and badges. */
export function GameCard({ game, priority = false, size = "md" }: { game: GameCardData; priority?: boolean; size?: "md" | "lg" }) {
  const rating = ratingPercent(game.likes, game.dislikes);
  const href = gameHref(game);
  return (
    <Link
      href={href}
      data-game-card
      data-game={JSON.stringify({ slug: game.slug, title: game.title, href, thumb: game.thumbnailUrl, category: game.category })}
      className="group block rounded-2xl outline-offset-4 focus-visible:outline-2 focus-visible:outline-gold"
    >
      <div className={`relative overflow-hidden rounded-2xl border border-white/[0.07] bg-navy-800 shadow-lg shadow-black/30 transition duration-300 group-hover:-translate-y-1 group-hover:border-gold/50 group-hover:shadow-gold/10 ${size === "lg" ? "aspect-[16/10]" : "aspect-[4/3]"}`}>
        <GameThumb slug={game.slug} title={game.title} category={game.category} src={game.thumbnailUrl} priority={priority}
          className="transition-transform duration-500 group-hover:scale-[1.05]" />
        {game.previewVideoUrl && <HoverPreview src={game.previewVideoUrl} />}
        <div className="absolute inset-x-2 top-2 flex flex-wrap gap-1.5">
          {game.original && <span className="rounded-full bg-gold px-2 py-0.5 text-[10px] font-bold tracking-[0.1em] text-navy shadow">NUVSERA ORIGINAL</span>}
          {game.sample && <span className="rounded-full bg-white/85 px-2 py-0.5 text-[10px] font-bold tracking-[0.1em] text-navy">SAMPLE</span>}
        </div>
        {game.mobile && (
          <span className="absolute right-2 bottom-2 inline-flex items-center gap-1 rounded-full bg-navy/80 px-2 py-0.5 text-[10px] font-semibold text-ivory backdrop-blur" title="Plays on phones and tablets">
            <Smartphone className="h-3 w-3" aria-hidden /> Mobile
          </span>
        )}
      </div>
      <div className="mt-2.5 flex items-start justify-between gap-2 px-0.5">
        <h3 className="line-clamp-1 text-sm font-semibold text-ivory group-hover:text-gold">{game.title}</h3>
        {rating !== null && (
          <span className="inline-flex flex-none items-center gap-1 text-xs text-muted" aria-label={`${rating}% of players liked it`}>
            <ThumbsUp className="h-3 w-3" aria-hidden /> {rating}%
          </span>
        )}
      </div>
      <p className="px-0.5 text-xs text-muted">{game.categoryName}</p>
    </Link>
  );
}
