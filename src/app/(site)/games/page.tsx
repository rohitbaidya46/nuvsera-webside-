import { Gamepad2 } from "lucide-react";
import { CategoryChips } from "@/components/games/CategoryChips";
import { GameRow } from "@/components/games/GameRow";
import { GameSearchBox } from "@/components/games/GameSearchBox";
import { HeroCarousel } from "@/components/games/HeroCarousel";
import { KidsZoneSection } from "@/components/games/KidsZoneSection";
import { RecentlyPlayed } from "@/components/games/RecentlyPlayed";
import { FaqList } from "@/components/site/FaqList";
import { JsonLd } from "@/components/site/JsonLd";
import { getPage } from "@/lib/content";
import { GAMES_BRAND, gameHref } from "@/lib/games/catalog";
import { getGamesHome } from "@/lib/games/queries";
import { absolute, buildMetadata } from "@/lib/seo";

export async function generateMetadata() {
  return buildMetadata("/games", {
    title: `${GAMES_BRAND} — Free Online Games, No Download`,
    description: "Play free online games in your browser on phone, tablet or computer: racing, car, action, shooting, puzzle, sports, 2 player and multiplayer games. No download and no login needed.",
  }, await getPage("games"));
}

const FAQS = [
  { question: "Are the games free?", answer: "Yes. Every game on Nuvsera Games is free to play. Some games show short ads, which pay for the site. There is nothing to buy, and no betting or prizes." },
  { question: "Can I play on my phone or tablet?", answer: "Yes. Games with the Mobile badge work on phones and tablets as well as computers. Some games play best with the device turned sideways." },
  { question: "Do I need to download anything or make an account?", answer: "No. Games run in your browser. An account is never needed to play." },
  { question: "Is there a safe area for young children?", answer: "Yes. The Kids Zone has four free learning games for ages 3 to 6: counting, shapes, colours and first letters. It has no ads, purchases, chat or logins, collects no data, and a parent gate protects the settings." },
  { question: "How do I play with friends?", answer: "Look for the 2 Player and Multiplayer categories. Our own games NEON RUSH and INDIAN FIRE let two people share one screen, or play online together with a room code." },
];

export default async function GamesHomePage() {
  const home = await getGamesHome();
  const hero = home.featured.length ? home.featured : home.originals;
  // New / Trending / Most played only make sense once there are enough games to differ.
  const showRankings = home.total >= 8;
  const listed = [...hero, ...home.originals.filter((g) => !hero.some((h) => h.slug === g.slug))];
  const itemList = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: `${GAMES_BRAND}: featured games`,
    itemListElement: listed.map((g, i) => ({ "@type": "ListItem", position: i + 1, url: absolute(gameHref(g)), name: g.title })),
  };

  return (
    <>
      {listed.length > 0 && <JsonLd data={itemList} />}
      <div className="container-x pt-20 pb-20 sm:pt-28 lg:pt-32">
        <header className="mb-6 flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="eyebrow"><Gamepad2 className="h-4 w-4" aria-hidden /> {GAMES_BRAND}</p>
            <h1 className="mt-3 font-display text-3xl tracking-[0.05em] text-ivory sm:text-4xl">Free online games</h1>
            <p className="mt-2 text-sm text-muted">
              {home.total > 0 ? `${home.total} games · ` : ""}No download · No login · Phone, tablet and computer
            </p>
          </div>
          <GameSearchBox className="w-full md:w-96" />
        </header>

        <HeroCarousel games={hero} />

        <div className="mt-8">
          <CategoryChips categories={home.categories} />
        </div>

        <RecentlyPlayed />

        <GameRow id="originals-heading" title="Nuvsera Originals" intro="Made by our own team. Play alone, with a friend on one screen, or online." games={home.originals} />
        <KidsZoneSection />
        {showRankings && (
          <>
            <GameRow id="new-heading" title="New games" games={home.newest} />
            <GameRow id="trending-heading" title="Trending now" games={home.trending} />
            <GameRow id="popular-heading" title="Most played" games={home.mostPlayed} />
          </>
        )}
        <GameRow id="all-heading" title="All games" games={home.all} layout="grid" />

        {home.total === 0 && (
          <p className="mt-12 rounded-2xl border border-white/10 p-8 text-center text-muted">Games are on their way. Please check back soon.</p>
        )}

        <section aria-labelledby="about-games" className="mt-20 grid gap-10 border-t border-gold/15 pt-12 lg:grid-cols-[1fr_1.2fr]">
          <div>
            <h2 id="about-games" className="font-display text-2xl tracking-[0.05em] text-ivory">About {GAMES_BRAND}</h2>
            <div className="mt-4 space-y-3 text-sm leading-7 text-muted">
              <p>
                {GAMES_BRAND} is a free browser games site by Nuvsera Technology. Every game runs in your browser on a phone, tablet or computer,
                with no download and no account.
              </p>
              <p>
                Alongside our own Nuvsera Originals, we add games from licensed game publishers that let sites like ours embed their games.
                Each game page says who made it.
              </p>
            </div>
          </div>
          <div>
            <h2 className="sr-only">Questions about {GAMES_BRAND}</h2>
            <FaqList items={FAQS} />
          </div>
        </section>
      </div>
    </>
  );
}
