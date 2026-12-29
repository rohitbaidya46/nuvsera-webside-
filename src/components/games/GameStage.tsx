"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Flag, Maximize2, Minimize2, Play, RotateCcw, Share2, Smartphone, ThumbsDown, ThumbsUp, X } from "lucide-react";
import { LogoMark } from "@/components/site/Logo";
import { compactNumber, gameHref } from "@/lib/games/catalog";
import { GameThumb } from "./GameThumb";
import { rememberGame } from "./RecentlyPlayed";

export type StageGame = {
  slug: string;
  title: string;
  category: string;
  thumbnailUrl: string | null;
  original: boolean;
  /** Where the game runs: our own page for originals, the network's embed URL for licensed games. */
  src: string;
  orientation: "ANY" | "LANDSCAPE" | "PORTRAIT";
  mobile: boolean;
  aspect: number; // width / height
  likes: number;
  dislikes: number;
  plays: number;
};

const VOTES_KEY = "nv_game_votes";
const REASONS = [
  ["BROKEN", "It doesn't load or doesn't work"],
  ["INAPPROPRIATE", "Inappropriate content"],
  ["ADS", "Problem with ads"],
  ["COPYRIGHT", "Copyright problem"],
  ["OTHER", "Something else"],
] as const;

function readVotes(): Record<string, number> {
  try {
    const v = JSON.parse(localStorage.getItem(VOTES_KEY) || "{}");
    return v && typeof v === "object" ? v : {};
  } catch {
    return {};
  }
}

function post(url: string, body: unknown) {
  return fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), keepalive: true });
}

/**
 * The game player and its toolbar.
 *  - The game loads only when the visitor presses Play, so the page itself stays fast.
 *  - Licensed network games run in a sandboxed iframe (scripts, pointer lock, pop-ups for the network's ads;
 *    never navigation of this page). Network ads, including any pre-roll, come from the network's SDK inside it.
 *  - Nuvsera Originals are our own pages on this site and load without a sandbox.
 */
export function GameStage({ game }: { game: StageGame }) {
  const wrap = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const [phase, setPhase] = useState<"idle" | "loading" | "playing">("idle");
  const [full, setFull] = useState<"off" | "native" | "css">("off");
  const [vote, setVote] = useState(0);
  const [counts, setCounts] = useState({ likes: game.likes, dislikes: game.dislikes });
  const [toast, setToast] = useState("");
  const [rotate, setRotate] = useState(false);
  const [touch, setTouch] = useState(false);
  const [report, setReport] = useState<{ state: "form" | "sending" | "done"; error?: string }>({ state: "form" });
  const playedAt = useRef(0);

  useEffect(() => {
    setVote(readVotes()[game.slug] ?? 0);
    setTouch(matchMedia("(pointer: coarse)").matches);
  }, [game.slug]);

  const say = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(""), 2500);
  }, []);

  // Time played: sent when the page is hidden or closed.
  useEffect(() => {
    if (phase === "idle") return;
    const flush = () => {
      if (!playedAt.current) return;
      const seconds = Math.round((Date.now() - playedAt.current) / 1000);
      playedAt.current = document.visibilityState === "hidden" ? 0 : Date.now();
      if (seconds >= 5) navigator.sendBeacon?.("/api/games/play", JSON.stringify({ event: "time", slug: game.slug, seconds: Math.min(seconds, 4 * 3600) }));
    };
    const onVis = () => (document.visibilityState === "hidden" ? flush() : (playedAt.current = Date.now()));
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("pagehide", flush);
    return () => {
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("pagehide", flush);
    };
  }, [phase, game.slug]);

  // Ask phone players to turn the device for landscape games.
  useEffect(() => {
    if (phase === "idle" || game.orientation !== "LANDSCAPE" || !touch) return;
    const mq = matchMedia("(orientation: portrait)");
    const upd = () => setRotate(mq.matches);
    upd();
    mq.addEventListener("change", upd);
    return () => mq.removeEventListener("change", upd);
  }, [phase, game.orientation, touch]);

  // Native fullscreen state, and Esc for the CSS fallback (iPhone has no element fullscreen).
  useEffect(() => {
    const onFs = () => setFull(document.fullscreenElement ? "native" : (f) => (f === "native" ? "off" : f));
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setFull((f) => (f === "css" ? "off" : f)); };
    document.addEventListener("fullscreenchange", onFs);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("fullscreenchange", onFs);
      window.removeEventListener("keydown", onKey);
    };
  }, []);
  useEffect(() => {
    document.documentElement.style.overflow = full === "css" ? "hidden" : "";
  }, [full]);

  const toggleFull = async () => {
    if (full === "native") return void document.exitFullscreen().catch(() => {});
    if (full === "css") return setFull("off");
    const el = wrap.current;
    if (el?.requestFullscreen) {
      try {
        await el.requestFullscreen({ navigationUI: "hide" });
        return;
      } catch { /* fall through to the CSS version */ }
    }
    setFull("css");
  };

  const start = () => {
    if (phase !== "idle") return;
    setPhase("loading");
    playedAt.current = Date.now();
    rememberGame({ slug: game.slug, title: game.title, href: gameHref(game), thumb: game.thumbnailUrl, category: game.category });
    post("/api/games/play", { event: "start", slug: game.slug }).catch(() => {});
    // On phones and tablets a game inside the page is too small: go fullscreen straight away (Play is the user gesture).
    if (touch) void toggleFull();
  };

  const loaded = () => {
    if (phase === "idle") return;
    // Keep the logo up for a moment so the switch isn't a flash.
    setTimeout(() => {
      setPhase("playing");
      frame.current?.focus();
    }, 500);
  };

  const doVote = async (v: 1 | -1) => {
    const next = vote === v ? 0 : v;
    const prev = { vote, counts };
    setVote(next);
    setCounts((c) => ({
      likes: c.likes + (next === 1 ? 1 : 0) - (vote === 1 ? 1 : 0),
      dislikes: c.dislikes + (next === -1 ? 1 : 0) - (vote === -1 ? 1 : 0),
    }));
    try {
      const r = await post("/api/games/vote", { slug: game.slug, value: next });
      const d = await r.json();
      if (!r.ok || !d.ok) throw new Error(d.error);
      setCounts({ likes: d.likes, dislikes: d.dislikes });
      const all = readVotes();
      if (next) all[game.slug] = next;
      else delete all[game.slug];
      localStorage.setItem(VOTES_KEY, JSON.stringify(all));
    } catch {
      setVote(prev.vote);
      setCounts(prev.counts);
      say("Couldn't save your vote. Please try again.");
    }
  };

  const share = async () => {
    const url = location.origin + gameHref(game);
    try {
      if (navigator.share && touch) return await navigator.share({ title: game.title, text: `Play ${game.title} free on Nuvsera Games`, url });
      await navigator.clipboard.writeText(url);
      say("Link copied");
    } catch (e) {
      if ((e as Error)?.name !== "AbortError") say(url);
    }
  };

  const sendReport = async (form: HTMLFormElement) => {
    const fd = new FormData(form);
    setReport({ state: "sending" });
    try {
      const r = await post("/api/games/report", { slug: game.slug, reason: fd.get("reason"), message: fd.get("message") || undefined, email: fd.get("email") || "" });
      const d = await r.json();
      if (!r.ok || !d.ok) throw new Error(d.fields ? Object.values(d.fields)[0] as string : d.error);
      setReport({ state: "done" });
    } catch (e) {
      setReport({ state: "form", error: (e as Error).message || "Couldn't send. Please try again." });
    }
  };

  const total = counts.likes + counts.dislikes;
  const btn = "inline-flex min-h-11 items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-4 text-sm font-medium text-ivory transition hover:border-gold/60 hover:text-gold";

  return (
    <div>
      <div
        ref={wrap}
        className={full === "css"
          ? "fixed inset-0 z-[100] bg-black"
          : "relative overflow-hidden rounded-2xl border border-gold/20 bg-black shadow-2xl shadow-black/40"}
      >
        <div className={full === "off" ? "relative mx-auto max-h-[78vh] w-full" : "relative h-full w-full"} style={full === "off" ? { aspectRatio: String(game.aspect) } : undefined}>
          {phase !== "idle" && (
            <iframe
              ref={frame}
              src={game.src}
              title={`${game.title} game`}
              onLoad={loaded}
              className="absolute inset-0 h-full w-full border-0"
              allow={game.original ? "fullscreen; gamepad; autoplay" : "autoplay; fullscreen; gamepad; accelerometer; gyroscope"}
              sandbox={game.original ? undefined : "allow-scripts allow-same-origin allow-pointer-lock allow-popups allow-popups-to-escape-sandbox allow-forms"}
              allowFullScreen
            />
          )}

          {phase !== "playing" && (
            <div className="absolute inset-0">
              <GameThumb slug={game.slug} title={game.title} category={game.category} src={game.thumbnailUrl} priority className="scale-105 blur-md brightness-50" />
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-5 p-6 text-center">
                {phase === "idle" ? (
                  <>
                    <div className="hidden aspect-[4/3] w-48 overflow-hidden rounded-2xl border border-gold/40 shadow-2xl sm:block">
                      <GameThumb slug={game.slug} title={game.title} category={game.category} src={game.thumbnailUrl} />
                    </div>
                    <h2 className="font-display text-2xl tracking-[0.06em] text-ivory sm:text-3xl">{game.title}</h2>
                    <button type="button" onClick={start} className="btn-gold px-10 py-4 text-lg" autoFocus={false}>
                      <Play className="h-5 w-5 fill-current" aria-hidden /> Play
                    </button>
                    {!game.mobile && touch && <p className="max-w-xs text-sm text-ivory/80">This game is made for a keyboard and mouse, so it may not work well on a touch screen.</p>}
                  </>
                ) : (
                  <div role="status" aria-live="polite" className="flex flex-col items-center gap-4">
                    <LogoMark className="h-20 w-20 animate-pulse" />
                    <p className="font-display text-sm tracking-[0.3em] text-gold">NUVSERA GAMES</p>
                    <p className="text-sm text-ivory/80">Loading {game.title}…</p>
                    {!game.original && <p className="max-w-xs text-xs text-ivory/60">An advert from the game's publisher may play before the game starts.</p>}
                  </div>
                )}
              </div>
            </div>
          )}

          {rotate && (
            <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-4 bg-navy/95 p-6 text-center">
              <Smartphone className="h-12 w-12 rotate-90 text-gold" aria-hidden />
              <p className="font-display text-lg text-ivory">Turn your device sideways</p>
              <p className="text-sm text-muted">This game plays best in landscape.</p>
              <button type="button" onClick={() => setRotate(false)} className="btn-outline">Play anyway</button>
            </div>
          )}

          {full === "css" && (
            <button type="button" onClick={() => setFull("off")} aria-label="Exit full screen" className="absolute top-3 right-3 z-20 grid h-11 w-11 place-items-center rounded-full bg-navy/80 text-ivory">
              <X className="h-5 w-5" aria-hidden />
            </button>
          )}
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button type="button" onClick={() => doVote(1)} aria-pressed={vote === 1} className={`${btn} ${vote === 1 ? "!border-gold !bg-gold !text-navy" : ""}`}>
          <ThumbsUp className="h-4 w-4" aria-hidden /> <span>Like</span>
          <span className="text-xs opacity-80">{compactNumber(counts.likes)}</span>
        </button>
        <button type="button" onClick={() => doVote(-1)} aria-pressed={vote === -1} className={`${btn} ${vote === -1 ? "!border-white/40 !bg-white/15" : ""}`}>
          <ThumbsDown className="h-4 w-4" aria-hidden /> <span>Dislike</span>
          <span className="text-xs opacity-80">{compactNumber(counts.dislikes)}</span>
        </button>
        <button type="button" onClick={share} className={btn}><Share2 className="h-4 w-4" aria-hidden /> Share</button>
        <button type="button" onClick={() => { setReport({ state: "form" }); dialog.current?.showModal(); }} className={btn}><Flag className="h-4 w-4" aria-hidden /> Report</button>
        <span className="ml-auto flex items-center gap-2">
          {phase === "playing" && (
            <button type="button" onClick={() => { const f = frame.current; if (f) f.src = game.src; }} className={btn} aria-label="Restart game">
              <RotateCcw className="h-4 w-4" aria-hidden />
            </button>
          )}
          <button type="button" onClick={toggleFull} className={btn}>
            {full === "off" ? <Maximize2 className="h-4 w-4" aria-hidden /> : <Minimize2 className="h-4 w-4" aria-hidden />}
            {full === "off" ? "Fullscreen" : "Exit fullscreen"}
          </button>
        </span>
      </div>
      <p className="mt-2 text-xs text-muted">
        {total >= 5 ? `${Math.round((counts.likes / total) * 100)}% of ${compactNumber(total)} players liked it · ` : ""}
        {game.plays > 0 ? `${compactNumber(game.plays)} plays` : "New game"}
      </p>
      <p role="status" aria-live="polite" className={`fixed bottom-24 left-1/2 z-[110] -translate-x-1/2 rounded-full bg-ivory px-4 py-2 text-sm font-medium text-navy shadow-lg transition ${toast ? "opacity-100" : "pointer-events-none opacity-0"}`}>
        {toast}
      </p>

      <dialog ref={dialog} aria-labelledby="report-title" className="m-auto w-[min(28rem,calc(100%-2rem))] rounded-2xl border border-gold/25 bg-navy-800 p-0 text-ivory backdrop:bg-black/70">
        {report.state === "done" ? (
          <div className="p-6 text-center">
            <h2 id="report-title" className="font-display text-xl">Thank you</h2>
            <p className="mt-2 text-sm text-muted">We'll look into it. Reports help us keep the games working and safe.</p>
            <button type="button" onClick={() => dialog.current?.close()} className="btn-gold mt-6">Close</button>
          </div>
        ) : (
          <form method="dialog" className="grid gap-4 p-6" onSubmit={(e) => { e.preventDefault(); sendReport(e.currentTarget); }}>
            <div className="flex items-start justify-between gap-4">
              <h2 id="report-title" className="font-display text-xl">Report a problem with {game.title}</h2>
              <button type="button" onClick={() => dialog.current?.close()} aria-label="Close" className="grid h-9 w-9 flex-none place-items-center rounded-full hover:bg-white/10">
                <X className="h-4 w-4" aria-hidden />
              </button>
            </div>
            <fieldset className="grid gap-2">
              <legend className="mb-1 text-sm text-muted">What's wrong?</legend>
              {REASONS.map(([v, label], i) => (
                <label key={v} className="flex min-h-10 cursor-pointer items-center gap-3 rounded-lg border border-white/10 px-3 text-sm has-[:checked]:border-gold">
                  <input type="radio" name="reason" value={v} defaultChecked={i === 0} className="accent-[#e3a93b]" /> {label}
                </label>
              ))}
            </fieldset>
            <label className="grid gap-1 text-sm text-muted">
              Details (optional)
              <textarea name="message" rows={3} maxLength={1000} className="field" />
            </label>
            <label className="grid gap-1 text-sm text-muted">
              Your email, if you'd like a reply (optional)
              <input type="email" name="email" maxLength={200} autoComplete="email" className="field" />
            </label>
            {report.error && <p role="alert" className="text-sm text-red-300">{report.error}</p>}
            <p className="text-xs text-muted">We use your email only to reply about this report.</p>
            <button type="submit" disabled={report.state === "sending"} className="btn-gold">{report.state === "sending" ? "Sending…" : "Send report"}</button>
          </form>
        )}
      </dialog>
    </div>
  );
}
