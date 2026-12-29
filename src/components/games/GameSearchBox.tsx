"use client";
import { useEffect, useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Search, X } from "lucide-react";
import { categoryHref, gameHref, type GameCardData } from "@/lib/games/catalog";
import { GameThumb } from "./GameThumb";
import { CategoryIcon } from "./icons";

type Cat = { slug: string; name: string; icon: string };
export type SearchResponse = { q: string; total: number; games: GameCardData[]; categories: Cat[] };

/** Fetches search results, cancelling the previous request when a newer one starts. */
export function useGameSearch(query: string, limit: number, delay = 120) {
  const [data, setData] = useState<SearchResponse | null>(null);
  const [loading, setLoading] = useState(false);
  useEffect(() => {
    const q = query.trim();
    if (!q) { setData(null); setLoading(false); return; }
    const ctrl = new AbortController();
    setLoading(true);
    const t = setTimeout(() => {
      fetch(`/api/games/search?q=${encodeURIComponent(q)}&limit=${limit}`, { signal: ctrl.signal })
        .then((r) => r.json())
        .then((d: SearchResponse) => { setData(d); setLoading(false); })
        .catch((e) => { if (e.name !== "AbortError") setLoading(false); });
    }, delay);
    return () => { clearTimeout(t); ctrl.abort(); };
  }, [query, limit, delay]);
  return { data, loading };
}

/**
 * The portal's search box: suggestions appear as you type (typos are fine), arrow keys move through them,
 * Enter opens the chosen game or the full results page. Press "/" anywhere on the page to jump here.
 * Without JavaScript it is a plain form that goes to /games/search.
 */
export function GameSearchBox({ className = "" }: { className?: string }) {
  const router = useRouter();
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const { data, loading } = useGameSearch(q, 6);

  // Options: matching categories, then games, then "See all results".
  const options: { key: string; href: string; label: string; kind: "cat" | "game" | "all"; cat?: Cat; game?: GameCardData }[] = [];
  if (data && q.trim()) {
    for (const c of data.categories.slice(0, 2)) options.push({ key: `c-${c.slug}`, href: categoryHref(c.slug), label: `${c.name} games`, kind: "cat", cat: c });
    for (const g of data.games) options.push({ key: `g-${g.slug}`, href: gameHref(g), label: g.title, kind: "game", game: g });
    if (data.total > 0) options.push({ key: "all", href: `/games/search?q=${encodeURIComponent(q.trim())}`, label: `See all ${data.total} ${data.total === 1 ? "result" : "results"} for “${q.trim()}”`, kind: "all" });
  }
  const show = open && q.trim().length > 0 && !!data;

  useEffect(() => setActive(-1), [data]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.key === "/" && !e.ctrlKey && !e.metaKey && !/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) && !t.isContentEditable) {
        e.preventDefault();
        input.current?.focus();
      }
    };
    const onDown = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    window.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onDown);
    };
  }, []);

  const go = (href: string) => {
    setOpen(false);
    router.push(href);
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      if (!options.length) return;
      e.preventDefault();
      setOpen(true);
      const n = options.length;
      setActive((a) => (e.key === "ArrowDown" ? (a + 1) % n : (a - 1 + n) % n));
    } else if (e.key === "Enter" && show && active >= 0 && options[active]) {
      e.preventDefault();
      go(options[active].href);
    } else if (e.key === "Escape") {
      if (show) { e.preventDefault(); setOpen(false); }
      else if (q) { e.preventDefault(); setQ(""); }
    }
  };

  return (
    <div ref={box} className={`relative ${className}`}>
      <form action="/games/search" method="get" role="search" onSubmit={(e) => {
        e.preventDefault();
        if (q.trim()) go(`/games/search?q=${encodeURIComponent(q.trim())}`);
      }}>
        <label htmlFor={`${id}-q`} className="sr-only">Search games</label>
        <Search className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden />
        <input
          ref={input}
          id={`${id}-q`}
          name="q"
          type="search"
          value={q}
          onChange={(e) => { setQ(e.target.value); setOpen(true); }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKeyDown}
          placeholder="Search games"
          autoComplete="off"
          spellCheck={false}
          maxLength={80}
          role="combobox"
          aria-expanded={show}
          aria-controls={`${id}-list`}
          aria-autocomplete="list"
          aria-activedescendant={show && active >= 0 ? `${id}-o${active}` : undefined}
          className="h-12 w-full rounded-full border border-white/10 bg-white/[0.05] pr-12 pl-11 text-sm text-ivory placeholder:text-muted focus:border-gold/70 focus:outline-none [&::-webkit-search-cancel-button]:hidden"
        />
        {q ? (
          <button type="button" onClick={() => { setQ(""); input.current?.focus(); }} aria-label="Clear search"
            className="absolute top-1/2 right-2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full text-muted hover:text-ivory">
            <X className="h-4 w-4" aria-hidden />
          </button>
        ) : (
          <kbd className="pointer-events-none absolute top-1/2 right-4 hidden -translate-y-1/2 rounded border border-white/15 px-1.5 text-xs text-muted sm:block" aria-hidden>/</kbd>
        )}
      </form>

      <div className={`absolute inset-x-0 top-full z-40 mt-2 overflow-hidden rounded-2xl border border-gold/20 bg-navy-800 shadow-2xl shadow-black/50 ${show ? "" : "hidden"}`}>
        <ul id={`${id}-list`} role="listbox" aria-label="Search suggestions" className="max-h-[60vh] overflow-y-auto p-1.5">
          {options.map((o, i) => (
            <li key={o.key} id={`${id}-o${i}`} role="option" aria-selected={i === active}
              onPointerEnter={() => setActive(i)}
              onClick={() => go(o.href)}
              className={`flex min-h-12 cursor-pointer items-center gap-3 rounded-xl px-2.5 py-1.5 text-sm ${i === active ? "bg-white/[0.07]" : ""} ${o.kind === "all" ? "font-semibold text-gold" : "text-ivory"}`}>
              {o.game && (
                <span className="block aspect-[4/3] w-14 flex-none overflow-hidden rounded-lg">
                  <GameThumb slug={o.game.slug} title="" category={o.game.category} src={o.game.thumbnailUrl} />
                </span>
              )}
              {o.cat && <span className="grid h-10 w-14 flex-none place-items-center rounded-lg bg-white/[0.05] text-gold"><CategoryIcon name={o.cat.icon} className="h-5 w-5" /></span>}
              <span className="min-w-0">
                <span className="block truncate">{o.label}</span>
                {o.game && <span className="block text-xs text-muted">{o.game.original ? "Nuvsera Original · " : ""}{o.game.categoryName}</span>}
                {o.cat && <span className="block text-xs text-muted">Category</span>}
              </span>
            </li>
          ))}
        </ul>
        {data && !options.length && (
          <p className="px-4 py-4 text-sm text-muted">No games match “{q.trim()}”. Try another word or browse a category.</p>
        )}
      </div>
      <p className="sr-only" role="status" aria-live="polite">
        {show && !loading ? (data!.total ? `${data!.total} games found` : "No games found") : ""}
      </p>
    </div>
  );
}
