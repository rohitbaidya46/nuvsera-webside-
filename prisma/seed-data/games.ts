// Seed data for the Nuvsera Games portal.
// ORIGINALS are our own games and are seeded everywhere, production included.
// SAMPLE_GAMES are made-up placeholders so the portal looks complete in local development. They have no
// real game behind them, are seeded only with SEED_SAMPLE_GAMES=true, and the site only shows them when
// GAMES_SHOW_SAMPLES=true. Real network games arrive through the feed importer.
import type { ControlRow } from "../../src/lib/games/catalog";

export type GameSeed = {
  slug: string;
  title: string;
  description: string;
  instructions?: string;
  controls?: ControlRow[];
  developer: string;
  category: string; // primary category slug
  categories: string[];
  playUrl?: string;
  thumbnailUrl?: string;
  mobile: boolean;
  orientation?: "ANY" | "LANDSCAPE" | "PORTRAIT";
  /** The play frame's shape (only the ratio matters). Leave out for 16:9. */
  width?: number;
  height?: number;
  featured?: boolean;
  featuredRank?: number;
  trending?: boolean;
  tags?: string[];
  releasedAt: string;
  plays?: number;
  likes?: number;
  dislikes?: number;
};

export const ORIGINALS: GameSeed[] = [
  {
    slug: "neon-rush",
    title: "NEON RUSH",
    description:
      "Race a sports car through a neon city of the future. Weave through traffic, grab coins, fire your nitro and switch between night, day and rain. Play alone, race a friend on a split screen, or race friends online with a room code.",
    instructions: "Dodge the traffic and drive as far as you can. Coins add to your score; nitro gives a burst of speed. In 2-player and online races, the first to drive 3 km wins.",
    controls: [
      { keys: "W / Up", action: "Speed up" },
      { keys: "S / Down", action: "Brake" },
      { keys: "A / D or Left / Right", action: "Change lane" },
      { keys: "Space / Shift", action: "Nitro" },
      { keys: "P / Esc", action: "Pause" },
    ],
    developer: "Nuvsera Technology",
    category: "racing",
    categories: ["racing", "car", "3d", "2-player", "multiplayer"],
    playUrl: "/games/neon-rush",
    thumbnailUrl: "/images/games/neon-rush.jpg",
    mobile: true,
    orientation: "LANDSCAPE",
    featured: true,
    featuredRank: 1,
    trending: true,
    tags: ["neon", "future", "split screen", "online"],
    releasedAt: "2026-12-23",
  },
  {
    slug: "indian-fire",
    title: "INDIAN FIRE",
    description:
      "A free battle royale in your browser. Jump from the cargo plane over an island with a sandstone fort, a rail junction, docks, a farm and a tech park. Loot 8 guns, armour, med kits and grenades, stay inside the shrinking safe zone and be the last of 30 players standing. Also: practice against bots, a split screen for 2 players and an online deathmatch for up to 8.",
    instructions:
      "Battle royale: press Space (or DROP) to jump out of the plane, then open your parachute. Walk over ammo, armour and heals to take them; press F to pick up or swap a gun. Stay inside the blue safe zone: outside it you lose health every second. Supply drops with red smoke hold the best gear. Everything in the game is free; there is nothing to buy.",
    controls: [
      { keys: "W A S D", action: "Move" },
      { keys: "Mouse", action: "Look around" },
      { keys: "Left mouse", action: "Fire" },
      { keys: "Right mouse", action: "Aim (scope on the sniper and DMR)" },
      { keys: "Shift", action: "Sprint" },
      { keys: "Space", action: "Jump, drop from the plane, open the parachute" },
      { keys: "C / Z", action: "Crouch / prone" },
      { keys: "R", action: "Reload" },
      { keys: "F", action: "Pick up or swap a gun" },
      { keys: "1–4 / wheel", action: "Switch weapon" },
      { keys: "Q / E", action: "Med kit / energy drink" },
      { keys: "G", action: "Throw a grenade" },
      { keys: "M", action: "Big map" },
    ],
    developer: "Nuvsera Technology",
    category: "shooting",
    categories: ["shooting", "action", "3d", "2-player", "multiplayer"],
    playUrl: "/games/indian-fire",
    thumbnailUrl: "/images/games/indian-fire.jpg",
    mobile: true,
    orientation: "LANDSCAPE",
    featured: true,
    featuredRank: 2,
    tags: ["battle royale", "island", "third person", "split screen", "online"],
    releasedAt: "2026-12-23",
  },
  {
    slug: "ridge-rush",
    title: "RIDGE RUSH",
    description:
      "A free physics hill-driving game. Drive over endless hills in 5 worlds, from green valleys to a base on the moon. Flip in the air for bonus coins, grab fuel cans before the tank runs dry, and spend your coins on 6 vehicles, upgrades and characters. Levels, a daily challenge and events keep it fresh.",
    instructions:
      "Hold gas to climb and brake to slow down or reverse. In the air, gas tilts the car back and brake tilts it forward, so you can land on your wheels or flip for bonus coins. Pick up fuel cans to keep going: the run ends when the tank is empty or your driver lands on their head.",
    controls: [
      { keys: "Right / D / Up", action: "Gas (tilts back in the air)" },
      { keys: "Left / A / Down", action: "Brake or reverse (tilts forward in the air)" },
      { keys: "Esc", action: "Pause / back" },
      { keys: "Touch", action: "Gas and brake pedals on screen" },
    ],
    developer: "Nuvsera Technology",
    category: "racing",
    categories: ["racing", "car", "casual", "multiplayer"],
    playUrl: "/games/ridge-rush",
    thumbnailUrl: "/images/games/ridge-rush.jpg",
    mobile: true,
    orientation: "LANDSCAPE",
    featured: true,
    featuredRank: 3,
    tags: ["hill climb", "physics", "monster truck", "flips", "online"],
    releasedAt: "2026-12-31",
  },
  {
    slug: "rcm",
    title: "RCM",
    description:
      "A free first-person shooter demo in your browser, and an early look at the RCM shooter Nuvsera is building in Unreal Engine 5. Sprint, slide under barriers and mantle up ledges on a city street, aim down sights and tame the recoil of the Corvex AR-7 rifle and the Vela P9 pistol. Practise on the range, survive waves of bots in Bot Skirmish, or play online Team Deathmatch with up to 8 friends using a room code.",
    instructions:
      "Practice Range: shoot the targets at 10, 25, 50 and 75 m, try the mantle course and the slide lane; nothing can hurt you. Bot Skirmish: bots push down the street in waves and shoot back. Use the cars for cover; your health comes back after 4 seconds without damage. Online Team Deathmatch: make a room, share the code, and fight Cobalt against Ember; the first team to 30 kills wins. Pull down against the recoil to keep a burst on target. Everything is free; there is nothing to buy.",
    controls: [
      { keys: "W A S D", action: "Move" },
      { keys: "Mouse", action: "Look (click the game to lock the mouse)" },
      { keys: "Left mouse", action: "Fire" },
      { keys: "Right mouse", action: "Aim down sights" },
      { keys: "Shift", action: "Sprint" },
      { keys: "C / Ctrl", action: "Crouch; slide while sprinting" },
      { keys: "Space", action: "Jump; mantle at a ledge" },
      { keys: "R", action: "Reload" },
      { keys: "1 / 2 / Q / wheel", action: "Switch weapon" },
      { keys: "F", action: "Inspect weapon" },
      { keys: "Tab", action: "Scoreboard (online)" },
      { keys: "Esc", action: "Pause" },
    ],
    developer: "Nuvsera Technology",
    category: "shooting",
    categories: ["shooting", "action", "3d", "multiplayer"],
    playUrl: "/games/rcm",
    thumbnailUrl: "/images/games/rcm.jpg",
    mobile: true,
    orientation: "LANDSCAPE",
    featured: true,
    featuredRank: 4,
    trending: true,
    tags: ["fps", "first person", "city", "bots", "team deathmatch", "online"],
    releasedAt: "2027-01-01",
  },
  {
    slug: "kids-zone",
    title: "Kids Zone",
    description:
      "Four free 3D learning games for ages 3 to 6. Bubblo's Bubble Zoo: pop bubbles and count sea friends with Bubblo the whale. Pip's Shape Garden: find the shape that fits the hole. Dot's Colour Splash: paint with Dot the chameleon. Lumo's Letter Lanterns: light the lantern with the right letter, in English, Hindi or Bengali. No reading needed: every step is spoken and shown with big pictures. There are no ads, purchases, chat or logins, and no data is collected.",
    instructions:
      "Pick a game, then tap the green play button. The friendly guide says what to do and the card at the top shows it with a picture. Tap the right bubble, shape, paint pot or lantern. There is no losing and no timer; after two tries the right answer glows. Every level ends with a star. Each colour always has its own shape, so colourblind children can play too. Grown-ups: hold the lock button for 3 seconds for sound, music, language, a break reminder, reduced motion and resetting stars.",
    controls: [
      { keys: "Tap / click", action: "Choose a bubble, shape, paint pot or lantern" },
      { keys: "🔊 button", action: "Hear the instruction again" },
      { keys: "🏠 button", action: "Back to the level map" },
      { keys: "Hold 🔒 for 3 s", action: "Parent settings (with a maths question)" },
    ],
    developer: "Nuvsera Technology",
    category: "kids",
    categories: ["kids", "puzzle", "3d"],
    playUrl: "/games/kids-zone",
    thumbnailUrl: "/images/games/kids-zone.jpg",
    mobile: true,
    orientation: "ANY",
    featured: true,
    featuredRank: 5,
    tags: ["kids", "counting", "shapes", "colours", "letters", "hindi", "bengali", "learning", "preschool", "no ads"],
    releasedAt: "2027-01-02",
  },
  {
    slug: "ludo",
    title: "Ludo Yaar",
    description:
      "Free Ludo in your browser, made by Nuvsera. Play against the computer on Easy, Medium or Hard, pass one phone around for up to 4 people, or team up in 2 vs 2: Red and Yellow against Green and Blue, where teammates can't cut each other and the team wins when all 8 tokens are home. Also Quick Ludo with 2 tokens each and a 10-minute Timer mode. Choose the house rules, 5 board themes and English, Hindi or Bengali. No real money, no betting, nothing to buy.",
    instructions:
      "Tap the dice on your turn. A 6 brings a token out of its base. Tap a glowing token to move it all the way round the board and up your coloured path to the centre. Land on an opponent to send it back to base; stars and start squares are safe. A 6, a cut or a token reaching home gives you another roll, but three 6s in a row lose the turn. The first player with all 4 tokens home wins (in 2 vs 2, the first team with all 8). Every roll comes from a secure random generator.",
    controls: [
      { keys: "Tap / click the dice", action: "Roll" },
      { keys: "Tap / click a glowing token", action: "Move it" },
      { keys: "Pause button", action: "Resume, restart or quit" },
    ],
    developer: "Nuvsera Technology",
    category: "strategy",
    categories: ["strategy", "2-player", "casual"],
    playUrl: "/games/ludo",
    thumbnailUrl: "/images/games/ludo.jpg",
    mobile: true,
    orientation: "PORTRAIT",
    // A tall frame: the board sits between the player panels.
    width: 720,
    height: 1280,
    featured: true,
    featuredRank: 6,
    tags: ["ludo", "board game", "dice", "2 vs 2", "teams", "vs computer", "pass and play", "hindi", "bengali"],
    releasedAt: "2027-01-02",
  },
];

/** Placeholder entries (invented titles, no real game). Local development only. */
const s = (slug: string, title: string, category: string, categories: string[], description: string, extra: Partial<GameSeed> = {}): GameSeed => ({
  slug, title, category, categories: [category, ...categories], description, developer: "Sample Studio", mobile: true, releasedAt: "2026-10-01", ...extra,
});

export const SAMPLE_GAMES: GameSeed[] = [
  s("orbit-drift", "Orbit Drift", "racing", ["3d", "car"], "Drift around tight orbital tracks and chain boosts.", { featured: true, featuredRank: 3, plays: 182000, likes: 940, dislikes: 61, releasedAt: "2026-12-20" }),
  s("tile-tumble", "Tile Tumble", "puzzle", ["casual", "kids"], "Slide and stack falling tiles to clear the board.", { featured: true, featuredRank: 4, plays: 254000, likes: 1820, dislikes: 140 }),
  s("rooftop-runner", "Rooftop Runner", "adventure", ["action"], "Sprint, slide and leap across city rooftops.", { trending: true, plays: 98000, likes: 512, dislikes: 44, releasedAt: "2026-12-18" }),
  s("pixel-pitch", "Pixel Pitch", "sports", ["2-player", "casual"], "Quick five-a-side football with chunky pixel players.", { plays: 141000, likes: 803, dislikes: 90 }),
  s("castle-cards", "Castle Cards", "strategy", ["casual"], "Build your deck and defend three castle towers.", { plays: 67000, likes: 401, dislikes: 52, releasedAt: "2026-12-12" }),
  s("blob-bash-io", "Blob Bash.io", "io", ["multiplayer", "casual"], "Grow your blob, dodge bigger ones and top the board.", { trending: true, plays: 312000, likes: 2210, dislikes: 380 }),
  s("garden-match", "Garden Match", "puzzle", ["kids", "casual"], "Match three flowers to grow a tiny garden.", { plays: 205000, likes: 1504, dislikes: 98 }),
  s("canyon-cruiser", "Canyon Cruiser", "car", ["racing", "3d"], "Steer an off-road buggy down a red-rock canyon.", { plays: 76000, likes: 377, dislikes: 40, releasedAt: "2026-12-22" }),
  s("laser-lane", "Laser Lane", "shooting", ["action", "3d"], "Hold the lane against waves of target drones.", { plays: 88000, likes: 455, dislikes: 70 }),
  s("bubble-chef", "Bubble Chef", "casual", ["kids"], "Pop bubbles to collect ingredients and cook.", { plays: 59000, likes: 330, dislikes: 21, releasedAt: "2026-12-15" }),
  s("cricket-clash", "Cricket Clash", "sports", ["2-player"], "Bat and bowl in quick six-ball overs.", { trending: true, plays: 167000, likes: 1130, dislikes: 102 }),
  s("dungeon-dash", "Dungeon Dash", "adventure", ["action"], "Dash through rooms of traps to find the exit key.", { plays: 112000, likes: 690, dislikes: 77 }),
  s("tank-tactics", "Tank Tactics", "strategy", ["2-player", "shooting"], "Turn-based tank duels on destructible hills.", { plays: 93000, likes: 610, dislikes: 59, releasedAt: "2026-12-19" }),
  s("snake-garden-io", "Snake Garden.io", "io", ["multiplayer"], "Slither, collect and grow the longest snake.", { plays: 276000, likes: 1702, dislikes: 260 }),
  s("parking-pro", "Parking Pro", "car", ["puzzle"], "Park in tight spots without a scratch.", { plays: 134000, likes: 721, dislikes: 98 }),
  s("star-defender", "Star Defender", "shooting", ["action"], "Protect the space station from meteor swarms.", { plays: 71000, likes: 402, dislikes: 49, releasedAt: "2026-12-21" }),
  s("word-wheel", "Word Wheel", "puzzle", ["casual"], "Spin letters to find every hidden word.", { plays: 48000, likes: 299, dislikes: 18 }),
  s("hoop-flick", "Hoop Flick", "sports", ["casual", "kids"], "Flick the ball through moving hoops.", { plays: 102000, likes: 655, dislikes: 61 }),
  s("monster-mart", "Monster Mart", "casual", ["kids"], "Run a corner shop for friendly monsters.", { plays: 39000, likes: 240, dislikes: 12, releasedAt: "2026-12-24" }),
  s("sky-hopper", "Sky Hopper", "adventure", ["casual", "kids"], "Hop between floating islands and collect stars.", { plays: 87000, likes: 520, dislikes: 33 }),
];
