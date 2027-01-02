import { ArrowUpRight, Gamepad2, Users, Wifi } from "lucide-react";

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
    genre: "Island battle royale",
    image: "/images/games/indian-fire.jpg",
    text: "Jump from the cargo plane, loot guns, armour and med kits, and outlast 29 bots inside a shrinking safe zone. Eight districts to land in, from a sandstone fort to a rail junction.",
    modes: ["Battle royale: 30 players, last one standing", "2 players on one screen", "Online deathmatch for up to 8"],
  },
  {
    slug: "ridge-rush",
    title: "RIDGE RUSH",
    name: "Ridge Rush",
    genre: "Physics hill climb",
    image: "/images/games/ridge-rush.jpg",
    text: "Climb endless hills in 5 worlds, flip in the air for bonus coins and keep the fuel tank topped up. Unlock 6 vehicles, upgrades and characters.",
    modes: ["Endless hill climb, levels and a daily challenge", "6 vehicles and characters to unlock", "Online race for up to 4"],
  },
  {
    slug: "rcm",
    title: "RCM",
    name: "RCM",
    genre: "First-person shooter · browser demo",
    image: "/images/games/rcm.jpg",
    text: "An early look at the RCM shooter we are building in Unreal Engine 5. Sprint, slide and mantle down a city street, aim down sights and control the recoil of the Corvex AR-7.",
    modes: ["Practice range with targets at 10 to 75 m", "Bot Skirmish: waves of bots that shoot back", "Online Team Deathmatch for up to 8 with a room code"],
  },
  {
    slug: "kids-zone",
    title: "Kids Zone",
    name: "Kids Zone",
    genre: "Four learning games for ages 3 to 6",
    image: "/images/games/kids-zone.jpg",
    text: "A safe corner of our games for young children: count with Bubblo the whale, match shapes with Pip the hedgehog, paint with Dot the chameleon and find letters with Lumo the firefly. Everything is spoken in English, Hindi or Bengali, so no reading is needed.",
    modes: ["Numbers, shapes, colours and first letters", "No ads, purchases, chat or data collection", "One-finger play on phones and tablets"],
  },
  {
    slug: "ludo",
    title: "LUDO YAAR",
    name: "Ludo Yaar",
    genre: "Classic board game · 2 vs 2 teams",
    image: "/images/games/ludo.jpg",
    text: "Roll the dice, race your four tokens home and cut your rivals on the way. Team up 2 vs 2, play the computer on three levels, or pass one phone around. No real money, no betting.",
    modes: ["vs Computer: Easy, Medium or Hard", "2 vs 2 teams and Pass & Play for up to 4", "Quick Ludo and a 10-minute Timer mode"],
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
