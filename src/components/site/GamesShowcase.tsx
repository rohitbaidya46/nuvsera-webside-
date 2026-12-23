import { ArrowUpRight, Gamepad2, Monitor, Users, Wifi } from "lucide-react";

/**
 * The browser games on /games and in the home page's Game Play section.
 * The games themselves are static pages in public/games/<slug>/index.html.
 * Their online mode talks to the small game server in game-server/ (served at /game-ws).
 */
export const GAMES = [
  {
    slug: "neon-rush",
    title: "NEON RUSH",
    name: "Neon Rush",
    genre: "Future city racer",
    image: "/images/games/neon-rush.jpg",
    text: "Weave through traffic in a neon city of the future. Collect coins, fire nitro, and switch between night, day and rain. Three cars in the garage.",
    modes: ["Solo endless run", "2 players on one screen", "Online race with a room code"],
  },
  {
    slug: "indian-fire",
    title: "INDIAN FIRE",
    name: "Indian Fire",
    genre: "Third-person island shooter",
    image: "/images/games/indian-fire.jpg",
    text: "Fight on a sunset island with houses, watchtowers and exploding barrels. Bots fire back, headshots do double damage, and health comes back when you take cover.",
    modes: ["Solo against bots", "2 players on one screen", "Online deathmatch for up to 8"],
  },
] as const;

const MODE_ICONS = [Gamepad2, Users, Wifi];

export function GamesGrid({ headingLevel = "h3" }: { headingLevel?: "h2" | "h3" }) {
  const H = headingLevel;
  return (
    <ul className="grid gap-6 lg:grid-cols-2">
      {GAMES.map((g) => (
        <li key={g.slug} data-reveal className="card group flex flex-col overflow-hidden p-0">
          <a href={`/games/${g.slug}`} className="relative block aspect-video overflow-hidden" tabIndex={-1} aria-hidden>
            {/* Plain img: a static screenshot from the game, already sized for the card. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={g.image} alt="" width={1200} height={675} loading="lazy" className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.04]" />
            <span className="absolute left-4 top-4 rounded-full border border-gold/40 bg-navy/80 px-3 py-1 text-xs font-semibold tracking-[0.12em] text-gold backdrop-blur">FREE · IN YOUR BROWSER</span>
          </a>
          <div className="flex flex-1 flex-col p-6 sm:p-8">
            <p className="eyebrow">{g.genre}</p>
            <H className="mt-3 font-display text-2xl tracking-[0.08em] text-ivory">{g.title}</H>
            <p className="mt-3 text-sm leading-6 text-muted">{g.text}</p>
            <ul className="mt-5 grid gap-2">
              {g.modes.map((m, i) => {
                const Icon = MODE_ICONS[i];
                return (
                  <li key={m} className="flex items-center gap-3 text-sm text-ivory">
                    <Icon className="h-4 w-4 text-gold" aria-hidden /> {m}
                  </li>
                );
              })}
            </ul>
            <div className="mt-auto pt-7">
              <a href={`/games/${g.slug}`} className="btn-gold">
                Play {g.name} <ArrowUpRight className="h-4 w-4" aria-hidden />
              </a>
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}

export const HOW_TO_PLAY = [
  { icon: Monitor, title: "Play alone", text: "Open a game and press Solo. It runs in your browser on a computer, tablet or phone, with nothing to install." },
  { icon: Users, title: "Friend on the same screen", text: "Press 2 Players. The screen splits in two: one of you uses the keyboard (and mouse), the other a second set of keys or a gamepad." },
  { icon: Wifi, title: "Friends online", text: "Press Online and create a room. Send your friends the five-letter room code or the invite link, and start when everyone is in." },
];
