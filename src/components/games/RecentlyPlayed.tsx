"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { History, X } from "lucide-react";
import { GameThumb } from "./GameThumb";

// "Recently played" lives only in this browser (localStorage), so it works without an account.
const KEY = "nv_recent_games";
const MAX = 12;
type Recent = { slug: string; title: string; href: string; thumb: string | null; category: string };

function read(): Recent[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || "[]");
    return Array.isArray(v) ? v.filter((r) => r && typeof r.slug === "string" && typeof r.href === "string" && r.href.startsWith("/games/")).slice(0, MAX) : [];
  } catch {
    return [];
  }
}

/** Records a game as played. Called when a game link is opened (and, later, by the game page itself). */
export function rememberGame(r: Recent) {
  try {
    localStorage.setItem(KEY, JSON.stringify([r, ...read().filter((x) => x.slug !== r.slug)].slice(0, MAX)));
  } catch { /* storage full or blocked: nothing to do */ }
}

/** Shows the games this browser opened recently. Renders nothing until there is at least one. */
export function RecentlyPlayed() {
  const [items, setItems] = useState<Recent[]>([]);
  useEffect(() => {
    setItems(read());
    // Any link carrying data-game (cards, carousel) counts as "played" when opened.
    const onClick = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.("[data-game]");
      if (!a) return;
      try { rememberGame(JSON.parse(a.getAttribute("data-game") || "")); } catch { /* malformed: ignore */ }
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);
  if (!items.length) return null;
  return (
    <section aria-labelledby="recent-heading" className="mt-12">
      <div className="flex items-end justify-between gap-4">
        <h2 id="recent-heading" className="flex items-center gap-2 font-display text-xl tracking-[0.06em] text-ivory sm:text-2xl">
          <History className="h-5 w-5 text-gold" aria-hidden /> Recently played
        </h2>
        <button type="button" onClick={() => { localStorage.removeItem(KEY); setItems([]); }} className="inline-flex min-h-11 items-center gap-1 text-sm text-muted hover:text-gold">
          <X className="h-4 w-4" aria-hidden /> Clear
        </button>
      </div>
      <ul className="-mx-5 mt-4 flex gap-3 overflow-x-auto px-5 pb-2 sm:mx-0 sm:px-0">
        {items.map((r) => (
          <li key={r.slug} className="w-36 flex-none sm:w-40">
            <Link href={r.href} className="group block">
              <div className="aspect-[4/3] overflow-hidden rounded-xl border border-white/[0.07] group-hover:border-gold/50">
                <GameThumb slug={r.slug} title={r.title} category={r.category} src={r.thumb} />
              </div>
              <p className="mt-1.5 line-clamp-1 text-xs font-semibold text-ivory group-hover:text-gold">{r.title}</p>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
