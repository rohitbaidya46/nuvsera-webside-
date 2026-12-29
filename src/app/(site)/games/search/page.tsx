import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { CategoryChips } from "@/components/games/CategoryChips";
import { SearchResults } from "@/components/games/SearchResults";
import { GAMES_BRAND } from "@/lib/games/catalog";
import { findGames, getGamesHome, matchingCategories } from "@/lib/games/queries";
import { buildMetadata } from "@/lib/seo";

type Props = { searchParams: Promise<{ q?: string | string[] }> };

const queryOf = (q: string | string[] | undefined) => (Array.isArray(q) ? q[0] : q ?? "").slice(0, 80);

export async function generateMetadata({ searchParams }: Props) {
  const q = queryOf((await searchParams).q).trim();
  // Search results are thin, changing pages: keep them out of search engines (links are still followed).
  return buildMetadata("/games/search", {
    title: q ? `“${q}” games | ${GAMES_BRAND}` : `Search games | ${GAMES_BRAND}`,
    description: `Search free online games on ${GAMES_BRAND} by name, category or type.`,
  }, null, { robots: { index: false, follow: true } });
}

export default async function GamesSearchPage({ searchParams }: Props) {
  const q = queryOf((await searchParams).q);
  const [found, home] = await Promise.all([findGames(q, 48), getGamesHome()]);

  return (
    <div className="container-x pt-20 pb-20 sm:pt-28 lg:pt-32">
      <nav aria-label="Breadcrumb" className="mb-5 text-xs tracking-[0.14em] text-muted uppercase">
        <ol className="flex flex-wrap items-center gap-1.5">
          <li><Link href="/games" className="hover:text-gold">{GAMES_BRAND}</Link></li>
          <li aria-hidden><ChevronRight className="h-3 w-3" /></li>
          <li aria-current="page" className="text-gold">Search</li>
        </ol>
      </nav>
      <h1 className="mb-6 font-display text-3xl tracking-[0.05em] text-ivory sm:text-4xl">Search games</h1>

      <SearchResults
        initial={{ q, total: found.total, games: found.games, categories: matchingCategories(q) }}
        popular={found.popular}
      />

      <section aria-labelledby="browse-heading" className="mt-16 border-t border-gold/15 pt-10">
        <h2 id="browse-heading" className="mb-5 font-display text-xl tracking-[0.06em] text-ivory">Browse by category</h2>
        <CategoryChips categories={home.categories} />
      </section>
    </div>
  );
}
