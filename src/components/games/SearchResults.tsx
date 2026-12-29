"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Search, X } from "lucide-react";
import { categoryHref, type GameCardData } from "@/lib/games/catalog";
import { GameCard } from "./GameCard";
import { useGameSearch, type SearchResponse } from "./GameSearchBox";
import { CategoryIcon } from "./icons";

/**
 * The search page: results update as you type, and the address bar keeps the query so the page can be
 * shared or reloaded. The first results are rendered on the server, so the page works without JavaScript.
 */
export function SearchResults({ initial, popular }: { initial: SearchResponse; popular: GameCardData[] }) {
  const [q, setQ] = useState(initial.q);
  const input = useRef<HTMLInputElement>(null);
  const { data: live, loading } = useGameSearch(q, 48);
  const data = q.trim() === initial.q.trim() && !live ? initial : live;

  useEffect(() => {
    const url = q.trim() ? `/games/search?q=${encodeURIComponent(q.trim())}` : "/games/search";
    if (location.pathname + location.search !== url) history.replaceState(history.state, "", url);
    document.title = q.trim() ? `“${q.trim()}” games | Nuvsera Games` : "Search games | Nuvsera Games";
  }, [q]);

  const hasQuery = q.trim().length > 0;
  const games = hasQuery ? data?.games ?? [] : [];
  const total = hasQuery ? data?.total ?? 0 : 0;
  const cats = hasQuery ? data?.categories ?? [] : [];

  return (
    <>
      <form action="/games/search" method="get" role="search" onSubmit={(e) => { e.preventDefault(); input.current?.blur(); }} className="relative max-w-2xl">
        <label htmlFor="games-q" className="sr-only">Search games</label>
        <Search className="pointer-events-none absolute top-1/2 left-5 h-5 w-5 -translate-y-1/2 text-muted" aria-hidden />
        <input
          ref={input}
          id="games-q"
          name="q"
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Game name, category or type"
          autoComplete="off"
          spellCheck={false}
          maxLength={80}
          autoFocus={!initial.q}
          aria-describedby="games-q-status"
          className="h-14 w-full rounded-full border border-white/10 bg-white/[0.05] pr-14 pl-14 text-base text-ivory placeholder:text-muted focus:border-gold/70 focus:outline-none [&::-webkit-search-cancel-button]:hidden"
        />
        {q && (
          <button type="button" onClick={() => { setQ(""); input.current?.focus(); }} aria-label="Clear search"
            className="absolute top-1/2 right-3 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full text-muted hover:text-ivory">
            <X className="h-5 w-5" aria-hidden />
          </button>
        )}
      </form>

      <p id="games-q-status" role="status" aria-live="polite" className="mt-4 min-h-5 text-sm text-muted">
        {!hasQuery ? "Typos are fine: we'll find the closest games." : loading && !data ? "Searching…" : total === 0 ? "" : `${total} ${total === 1 ? "game" : "games"} for “${q.trim()}”`}
      </p>

      {cats.length > 0 && (
        <ul className="mt-4 flex flex-wrap gap-2" aria-label="Matching categories">
          {cats.map((c) => (
            <li key={c.slug}>
              <Link href={categoryHref(c.slug)} className="inline-flex min-h-11 items-center gap-2 rounded-full border border-gold/50 bg-gold/10 px-4 text-sm font-semibold text-gold hover:bg-gold hover:text-navy">
                <CategoryIcon name={c.icon} className="h-4 w-4" /> All {c.name.toLowerCase()} games
              </Link>
            </li>
          ))}
        </ul>
      )}

      {games.length > 0 && (
        <ul className={`mt-8 grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 transition-opacity ${loading ? "opacity-70" : ""}`}>
          {games.map((g) => <li key={g.slug}><GameCard game={g} /></li>)}
        </ul>
      )}

      {hasQuery && data && total === 0 && (
        <div className="mt-6 rounded-2xl border border-white/10 p-6">
          <p className="text-ivory">No games match “{q.trim()}”.</p>
          <p className="mt-1 text-sm text-muted">Check the spelling, use fewer words, or try a category like racing or puzzle.</p>
        </div>
      )}

      {(!hasQuery || (data && total === 0)) && popular.length > 0 && (
        <section aria-labelledby="popular-heading" className="mt-12">
          <h2 id="popular-heading" className="font-display text-xl tracking-[0.06em] text-ivory">Popular games</h2>
          <ul className="mt-5 grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
            {popular.map((g) => <li key={g.slug}><GameCard game={g} /></li>)}
          </ul>
        </section>
      )}
    </>
  );
}
