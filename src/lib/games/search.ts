// Typo-tolerant game search. Plain functions with no database access: the server runs them over a
// cached list of games (see getSearchIndex in queries.ts), and tests can run them directly.
import type { GameCardData } from "./catalog";

/** One searchable game: what its card needs, plus the words it can be found by. */
export type SearchEntry = GameCardData & {
  /** Other category names, tags and the developer, space-separated. */
  terms: string;
  releasedAt: number; // ms, for "newest" tie-breaks
};

export type SearchResult = { games: GameCardData[]; total: number };

const SYNONYMS: Record<string, string> = {
  two: "2", player: "player", players: "player", multi: "multiplayer", mp: "multiplayer",
  shooter: "shooting", shoot: "shooting", race: "racing", racer: "racing", cars: "car", io: "io",
  kid: "kids", child: "kids", children: "kids", football: "soccer", "3-d": "3d",
};

/** Lower-case, strip accents and punctuation, split into words, singularise simple plurals. */
export function tokens(text: string): string[] {
  return text
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .split(" ")
    .filter(Boolean)
    .map((w) => SYNONYMS[w] ?? (w.length > 3 && w.endsWith("s") && !w.endsWith("ss") ? w.slice(0, -1) : w));
}

/** Edit distance with adjacent swaps (optimal string alignment), stopping early once it exceeds `max`. */
export function editDistance(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  const prev2 = new Array<number>(b.length + 1).fill(0);
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    let rowMin = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, prev2[j - 2] + 1);
      cur[j] = v;
      if (v < rowMin) rowMin = v;
    }
    if (rowMin > max) return max + 1;
    prev2.splice(0, prev2.length, ...prev);
    prev = cur;
  }
  return prev[b.length];
}

/** How many typos a word of this length may have. */
const allowed = (len: number) => (len <= 3 ? 0 : len <= 5 ? 1 : 2);

/** 0..1: how well one typed word matches one word of the game. */
function wordScore(q: string, w: string): number {
  if (q === w) return 1;
  if (q.length >= 2 && w.startsWith(q)) return 0.9; // still typing: "neo" → "neon"
  if (q.length >= 4 && w.includes(q)) return 0.6;
  const max = allowed(q.length);
  if (!max) return 0;
  const d = editDistance(q, w, max);
  if (d <= max) return 0.75 - 0.1 * d; // "raceing" → "racing"
  // A typo in a word that's still being typed: "nwon r" → compare with the same-length start of "neon".
  if (w.length > q.length) {
    const p = editDistance(q, w.slice(0, q.length), max);
    if (p <= max) return 0.6 - 0.1 * p;
  }
  return 0;
}

type Prepared = { entry: SearchEntry; title: string[]; titleJoined: string; other: string[] };

/** Words of each game, worked out once per index. */
export function prepare(entries: SearchEntry[]): Prepared[] {
  return entries.map((entry) => {
    const title = tokens(entry.title);
    return { entry, title, titleJoined: title.join(""), other: tokens(`${entry.categoryName} ${entry.terms}`) };
  });
}

/**
 * Finds games whose title, categories, tags or developer match every typed word (allowing typos),
 * best matches first; ties go to the most played.
 */
export function searchGames(index: Prepared[], query: string, limit = 48): SearchResult {
  const q = tokens(query).slice(0, 8);
  if (!q.length) return { games: [], total: 0 };
  const qJoined = q.join("");
  const scored: { e: SearchEntry; s: number }[] = [];

  for (const p of index) {
    let total = 0;
    let ok = true;
    for (const t of q) {
      let best = 0;
      // Title words count most; an exact category or tag word ("car") still beats a title word it only starts ("cards").
      for (const w of p.title) { const s = wordScore(t, w); best = Math.max(best, s === 1 ? 3 : s * 2.6); }
      if (best < 3) for (const w of p.other) best = Math.max(best, wordScore(t, w) * 2.5);
      if (!best) { ok = false; break; }
      total += best;
    }
    // Words typed without spaces ("bubblechef") or with one too many ("sky hop per").
    if (!ok && qJoined.length >= 4) {
      const d = p.titleJoined.startsWith(qJoined) ? 0 : editDistance(qJoined, p.titleJoined.slice(0, qJoined.length), allowed(qJoined.length));
      if (d <= allowed(qJoined.length)) { ok = true; total = q.length * (3 - d); }
    }
    if (!ok) continue;
    if (p.titleJoined.startsWith(qJoined)) total += 2; // the title starts with what was typed
    if (p.titleJoined === qJoined) total += 3;
    scored.push({ e: p.entry, s: total });
  }

  scored.sort((a, b) => b.s - a.s || b.e.plays - a.e.plays || b.e.releasedAt - a.e.releasedAt);
  return { games: scored.slice(0, limit).map(({ e }) => toCard(e)), total: scored.length };
}

function toCard(e: SearchEntry): GameCardData {
  const { terms: _t, releasedAt: _r, ...card } = e;
  return card;
}
