# Nuvsera Games portal (`/games`)

A free browser-games portal inside the Nuvsera website: no download, and no login needed to play.
It shows two kinds of games:

- **Nuvsera Originals:** our own games, hosted on this site (NEON RUSH, INDIAN FIRE, RIDGE RUSH, RCM, and the Kids Zone for ages 3–6). They carry a "Nuvsera Original" badge.
- **Licensed network games:** imported from the publisher feeds of GameDistribution, GamePix and GameMonetize. Only from networks that have approved our publisher account, and always with the network's own embed, ad SDK and attribution.

We never copy, scrape, re-host or iframe games from other portals.

## Status

| Step | What | Status |
| --- | --- | --- |
| 1 | Project structure, database schema, games home page with sample data | **Done** |
| 2 | Game page: player (iframe for network games, direct for originals), loading screen with pre-roll slot, Like / Dislike / Share / Report / Fullscreen, controls table, similar games, FAQ, JSON-LD `VideoGame`; play / vote / report APIs | Done |
| 3 | Category pages with sort (done in step 1); search page with instant, typo-tolerant results and a search box on every portal page | Done |
| 4 | Feed importer for the three networks + daily cron, play / vote / report APIs | To do |
| 5 | Admin: import and approve games, featured / trending, categories and SEO, upload originals, stats, reports | To do |
| 6 | Optional Google sign-in (favourites, history, achievements), AdSense slots with consent, light theme | To do |

## Decisions in this first step

- **Name and address:** "Nuvsera Games" at `nuvseratechnology.com/games`. The name is one constant (`GAMES_BRAND` in `src/lib/games/catalog.ts`). A subdomain can come later.
- **Same stack as the website:** Next.js 15 App Router, Prisma and PostgreSQL, so it deploys with `update.sh` like everything else.
- **Caching:** the Next.js data cache (5 minutes, tag `games`) instead of Redis for now. Add Redis only if the database becomes the bottleneck.
- **Theme:** dark only, like the rest of the public site. The light theme comes with step 6.
- **Placeholder data:** sample games never reach production (see "Sample data" below).

## Folder structure

```
prisma/
  schema.prisma                     Game, GameCategory, GameCategoryLink, GameStatDaily, GameVote,
                                    GameReport, GameFeedSync, Player, PlayerFavorite,
                                    PlayerGameHistory, PlayerAchievement (+ enums)
  migrations/20261229000000_games_portal/migration.sql
  seed-data/games.ts                the 2 originals + 20 made-up sample games
  seed.ts                           seedGames(): categories, originals, samples if opted in

src/lib/games/
  catalog.ts                        categories, card type, URL helpers (pure data)
  queries.ts                        cached database reads for the pages (server only)

src/components/games/
  HeroCarousel.tsx                  featured games carousel (client)
  CategoryChips.tsx                 category chips with game counts
  GameRow.tsx                       titled row: sideways scroller or grid
  GameCard.tsx                      card: thumbnail, title, rating, Original / Mobile badges
  GameThumb.tsx                     thumbnail, or generated art when a game has none
  HoverPreview.tsx                  muted preview clip on hover (client)
  RecentlyPlayed.tsx                recently played, kept in localStorage (client)
  icons.tsx                         category icon keys -> icons

src/app/(site)/games/
  page.tsx                          /games home
  category/[slug]/page.tsx          /games/category/racing?sort=popular|new|top
  [category]/[slug]/page.tsx        /games/racing/neon-rush (for now: sends originals to their player)

public/games/<slug>/index.html      the originals themselves (static, own CSP)
public/games/lib/                   three.js, fonts and the online lobby shared by the originals
game-server/                        WebSocket server for online play in the originals
```

Planned for the next steps:

```
src/app/(site)/games/search/                      search page
src/app/api/games/{play,vote,report}/route.ts     play counts, likes, reports
src/app/api/cron/games-feed/route.ts              daily feed sync (CRON_SECRET, like the other crons)
src/lib/games/feeds/{gamedistribution,gamepix,gamemonetize}.ts   one adapter per network
src/app/admin/(panel)/games/                      admin screens
```

## Database schema in short

- **`Game`:** one row per game.
  - `source`: ORIGINAL, GAMEDISTRIBUTION, GAMEPIX, GAMEMONETIZE or SAMPLE.
  - `status`: DRAFT means imported and waiting for approval; PUBLISHED; HIDDEN.
  - `embedUrl` is for network games, `playUrl` for originals.
  - Also holds the controls table, mobile and orientation, featured and trending, running totals (plays, likes, dislikes), SEO fields, and the raw feed entry.
  - `(source, externalId)` is unique, so re-importing a feed updates rows instead of duplicating them.
- **`GameCategory`** and **`GameCategoryLink`:** a game has one primary category, which sets its URL (`/games/<primary>/<slug>`), and can be in many categories.
  - `kids` marks categories that need child-safe ad settings.
- **`GameStatDaily`:** plays, seconds played and ad revenue (INR) per game per day. Trending and the admin stats read from it.
- **`GameVote`:** one like or dislike per visitor per game. The visitor is an HMAC of an anonymous cookie id, never an IP address.
- **`GameReport`:** problem reports from the Report button (broken, inappropriate, ads, copyright, other).
- **`GameFeedSync`:** a log of each feed import run.
- **`Player` and related tables:** optional Google sign-in for favourites, history and achievements. Playing never needs an account.

## Sample data

`prisma/seed-data/games.ts` has 20 invented sample games (made-up names, generated art, no real game behind them), so the portal looks complete on your own computer.

- **Seeding:** samples are only added when `SEED_SAMPLE_GAMES=true`.
- **Showing:** samples are only shown when `GAMES_SHOW_SAMPLES=true`. Both are `false` in production.
- **Labels:** each sample card has a SAMPLE label, and its game link answers 404.

To see the portal with samples locally:

```bash
SEED_SAMPLE_GAMES=true npx tsx prisma/seed.ts
GAMES_SHOW_SAMPLES=true npm run dev
```

Then open http://localhost:3000/games.

## Rules the code keeps to

- **Only approved feeds:** network games are imported as DRAFT. Nothing from a feed is shown until an admin publishes it, and only for networks whose publisher program approved us.
- **Network terms:** we keep each network's embed, ad SDK and attribution as their terms require.
- **Ads never cover games:** site ads (AdSense) will go between rows and in the sidebar, never over the game area.
- **No pushy ads:** no forced pop-ups and no misleading ads.
- **Kids:** the kids category uses child-safe ad settings.
- **Personal data:** an account is never required to play. Votes and recently-played history don't store personal data. Optional sign-in data follows the DPDP Act 2023, the same way as the rest of the site.

## Step 2: the game page

`/games/<category>/<slug>` (`src/app/(site)/games/[category]/[slug]/page.tsx`)

- **Player** (`src/components/games/GameStage.tsx`). The game loads only when the visitor presses Play, so the page stays fast.
  - Nuvsera Originals load their own page on this site (`/games/neon-rush`) in a frame. `?room=CODE` on the game page is passed through, so online invite links work.
  - Network games load their `embedUrl` in a **sandboxed** frame (scripts, pointer lock, and pop-ups for the network's ads; it can never navigate our page). The network's SDK inside that frame shows its own ads, including the pre-roll, as its terms require. We add no ads over the game.
  - Loading screen: the Nuvsera logo, plus a note that a publisher advert may play first (network games only).
  - On phones and tablets, Play also opens fullscreen. Landscape games show "Turn your device sideways" in portrait. iPhone has no element fullscreen, so a full-window mode is used there (Esc or ✕ to leave).
- **Buttons:** Like / Dislike (one vote per browser; press again to take it back), Share (share sheet on phones, copy link on computers), Report (reason, details and optional email), Restart, Fullscreen.
- **Info:** title, NUVSERA ORIGINAL badge, categories, developer and network, description, how to play, controls table, details box (platforms, release date, price, orientation), likes %, plays.
- **Rows:** Similar games (side column on wide screens, row elsewhere) and More from the category.
- **SEO:** title and description per game (admin `seoTitle` / `seoDescription` override them), OG image = thumbnail, JSON-LD `VideoGame` and `BreadcrumbList`, the About text, and an FAQ (the game's own `faqs` first, then "Is it free?", "Can I play on my phone?" and, for originals, "Can I play with friends?") with FAQ schema.
- A game whose category in the URL is wrong redirects (308) to the right one. Unpublished, hidden and sample games return 404 when samples are off. A game with no way to play (no `playUrl` or https `embedUrl`) also returns 404, so the sample games are not playable even in development.

### APIs

All are POST with JSON. The middleware already rejects cross-site POSTs to `/api/*`. Each is rate limited per network (hashed IP).

| Route | Body | What it does |
|---|---|---|
| `/api/games/play` | `{event:"start",slug}` or `{event:"time",slug,seconds}` | +1 play (at most one per network per game per 10 min), seconds played per day. Bots are ignored. No cookie, no stored IP. |
| `/api/games/vote` | `{slug,value:1/-1/0}` | Sets this browser's vote and returns the new totals. The voter id is a random httpOnly cookie (`nv_vid`, path `/api/games`, set only when someone votes); only an HMAC of it is stored. |
| `/api/games/report` | `{slug,reason,message?,email?}` | Saves a `GameReport` for the admin (step 5). 5 per hour per network. |

### Network embed hosts

The site's Content-Security-Policy only lets the page frame our own site. When a network approves us, add its embed host to `.env`, then restart:

```
GAMES_EMBED_HOSTS="https://<embed host from the network's docs>"
```

Comma-separate several. It is read when the server starts, so no rebuild is needed.

## Step 3: search

- **Search box** (`src/components/games/GameSearchBox.tsx`) on the games home, category and game pages.
  - Suggestions appear as you type: matching categories, up to 6 games, then "See all N results".
  - Arrow keys move through them, Enter opens one (or the full results), Esc closes. Press `/` anywhere to jump to the box.
  - It is an accessible combobox (screen readers hear the options and the result count). Without JavaScript it is a plain form.
- **Search page** `/games/search?q=…` (`src/app/(site)/games/search/page.tsx`, `src/components/games/SearchResults.tsx`).
  - Results update as you type, and the address keeps the query, so it can be shared.
  - The first results come from the server, so it works without JavaScript too.
  - Nothing found: a hint plus Popular games, and every page ends with Browse by category.
  - Kept out of Google (`noindex, follow`), as search result pages should be.
- **Matching** (`src/lib/games/search.ts`, plain functions with no database access):
  - It searches titles, categories, tags and the developer, and every typed word must match.
  - Typos: 1 allowed in 4–5 letter words, 2 in longer ones, including swapped letters (`indain` → INDIAN FIRE, `raceing` → racing).
  - It also matches partly typed words (`neo`), missing spaces (`neonrush`), plurals, and a few synonyms (`two players` → 2 Player, `shooter` → shooting).
  - Title matches rank first, then the most played games.
- **API**: `GET /api/games/search?q=…&limit=…`. The list of games is loaded once and kept in the server's memory for 2 minutes, so each search costs no database query. A newly published game shows in search within 2 minutes. It is read-only, so it is not rate limited; responses may be cached for 60 s.
- Not yet: the sitemap does not list the game and category pages. That comes with the SEO step.
