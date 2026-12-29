"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Play } from "lucide-react";
import { gameHref, type GameCardData } from "@/lib/games/catalog";
import { GameThumb } from "./GameThumb";

/**
 * Featured games carousel. Advances every 7 s, and stops while the pointer or keyboard focus is on it
 * or when the visitor prefers reduced motion. Arrows and dots work with the keyboard.
 */
export function HeroCarousel({ games }: { games: GameCardData[] }) {
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const reduced = useRef(false);
  const n = games.length;
  const go = useCallback((k: number) => setI(((k % n) + n) % n), [n]);

  useEffect(() => { reduced.current = matchMedia("(prefers-reduced-motion: reduce)").matches; }, []);
  useEffect(() => {
    if (n < 2 || paused || reduced.current) return;
    const t = setTimeout(() => go(i + 1), 7000);
    return () => clearTimeout(t);
  }, [i, n, paused, go]);

  if (!n) return null;
  return (
    <section
      aria-roledescription="carousel"
      aria-label="Featured games"
      className="relative overflow-hidden rounded-3xl border border-gold/20 bg-navy-800 shadow-2xl shadow-black/40"
      onPointerEnter={() => setPaused(true)} onPointerLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)} onBlurCapture={() => setPaused(false)}
    >
      <div className="relative aspect-square sm:aspect-[16/7]">
        {games.map((g, k) => (
          <div
            key={g.slug}
            role="group"
            aria-roledescription="slide"
            aria-label={`${k + 1} of ${n}: ${g.title}`}
            aria-hidden={k !== i}
            inert={k !== i}
            className={`absolute inset-0 transition-opacity duration-700 ${k === i ? "opacity-100" : "opacity-0"}`}
          >
            <GameThumb slug={g.slug} title={g.title} category={g.category} src={g.thumbnailUrl} priority={k === 0} />
            <div className="absolute inset-0 bg-gradient-to-t from-navy via-navy/55 to-transparent sm:bg-gradient-to-r sm:from-navy sm:via-navy/70 sm:to-transparent" />
            <div className="absolute inset-x-0 bottom-0 p-6 sm:inset-y-0 sm:right-auto sm:flex sm:max-w-xl sm:flex-col sm:justify-center sm:p-12">
              <p className="eyebrow">{g.original ? "Nuvsera Original" : "Featured"} · {g.categoryName}</p>
              <h2 className="mt-3 font-display text-3xl tracking-[0.05em] text-ivory sm:text-5xl">{g.title}</h2>
              <p className="mt-3 line-clamp-3 text-sm leading-6 text-ivory/85 sm:text-base">{g.description}</p>
              <div className="mt-6">
                <Link href={gameHref(g)} data-game={JSON.stringify({ slug: g.slug, title: g.title, href: gameHref(g), thumb: g.thumbnailUrl, category: g.category })} className="btn-gold">
                  <Play className="h-4 w-4 fill-current" aria-hidden /> Play now
                </Link>
              </div>
            </div>
          </div>
        ))}
      </div>
      {n > 1 && (
        <>
          <div className="absolute right-4 bottom-4 flex gap-2 sm:right-6 sm:bottom-6">
            <button type="button" onClick={() => go(i - 1)} aria-label="Previous game" className="grid h-11 w-11 place-items-center rounded-full border border-white/20 bg-navy/70 text-ivory backdrop-blur hover:border-gold hover:text-gold">
              <ChevronLeft className="h-5 w-5" aria-hidden />
            </button>
            <button type="button" onClick={() => go(i + 1)} aria-label="Next game" className="grid h-11 w-11 place-items-center rounded-full border border-white/20 bg-navy/70 text-ivory backdrop-blur hover:border-gold hover:text-gold">
              <ChevronRight className="h-5 w-5" aria-hidden />
            </button>
          </div>
          <div className="absolute top-4 right-4 flex gap-1 sm:top-6 sm:right-6">
            {games.map((g, k) => (
              <button key={g.slug} type="button" onClick={() => go(k)} aria-label={`Show ${g.title}`} aria-current={k === i}
                className="grid h-6 w-6 place-items-center">
                <span className={`block h-1.5 rounded-full transition-all ${k === i ? "w-5 bg-gold" : "w-1.5 bg-white/50"}`} />
              </button>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
