import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronRight } from "lucide-react";
import { CategoryChips } from "@/components/games/CategoryChips";
import { GameRow } from "@/components/games/GameRow";
import { GameSearchBox } from "@/components/games/GameSearchBox";
import { CategoryIcon } from "@/components/games/icons";
import { GAMES_BRAND, categoryHref } from "@/lib/games/catalog";
import { getCategoryPage, type CategorySort } from "@/lib/games/queries";
import { buildMetadata } from "@/lib/seo";

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ sort?: string }> };

const SORT_LABELS: Record<CategorySort, string> = { popular: "Popular", new: "New", top: "Top rated" };
const toSort = (s?: string): CategorySort => (s === "new" || s === "top" ? s : "popular");

export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  const data = await getCategoryPage(slug, "popular");
  if (!data) return {};
  const c = data.category;
  return buildMetadata(categoryHref(c.slug), {
    title: c.seoTitle || `${c.name} Games — Play Free Online | ${GAMES_BRAND}`,
    description: c.seoDescription || c.description || `Play free ${c.name.toLowerCase()} games online in your browser. No download, no login.`,
  });
}

export default async function GameCategoryPage({ params, searchParams }: Props) {
  const [{ slug }, { sort: rawSort }] = await Promise.all([params, searchParams]);
  const sort = toSort(rawSort);
  const data = await getCategoryPage(slug, sort);
  if (!data) notFound();
  const c = data.category;

  return (
    <div className="container-x pt-20 pb-20 sm:pt-28 lg:pt-32">
      <div className="mb-6 flex flex-col-reverse gap-4 sm:flex-row sm:items-center sm:justify-between">
        <nav aria-label="Breadcrumb" className="text-xs tracking-[0.14em] text-muted uppercase">
        <ol className="flex items-center gap-1.5">
          <li><Link href="/games" className="hover:text-gold">{GAMES_BRAND}</Link></li>
          <li aria-hidden><ChevronRight className="h-3 w-3" /></li>
          <li aria-current="page" className="text-gold">{c.name}</li>
        </ol>
      </nav>
        <GameSearchBox className="w-full sm:w-80" />
      </div>
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="flex items-center gap-3 font-display text-3xl tracking-[0.05em] text-ivory sm:text-4xl">
            <CategoryIcon name={c.icon} className="h-8 w-8 text-gold" /> {c.name} games
          </h1>
          {c.description && <p className="lead mt-3 max-w-2xl">{c.description}</p>}
        </div>
        <div role="group" aria-label="Sort games" className="flex flex-none gap-1 rounded-full border border-white/10 p-1">
          {(Object.keys(SORT_LABELS) as CategorySort[]).map((k) => (
            <Link
              key={k}
              href={k === "popular" ? categoryHref(c.slug) : `${categoryHref(c.slug)}?sort=${k}`}
              aria-current={k === sort ? "true" : undefined}
              className={`inline-flex min-h-10 items-center rounded-full px-4 text-sm font-medium ${k === sort ? "bg-gold text-navy" : "text-ivory hover:text-gold"}`}
            >
              {SORT_LABELS[k]}
            </Link>
          ))}
        </div>
      </header>

      <div className="mt-8">
        <CategoryChips categories={data.categories} active={c.slug} />
      </div>

      <div className="mt-10">
        {data.games.length ? (
          <GameRow id="category-games" title={`${data.games.length} ${c.name.toLowerCase()} ${data.games.length === 1 ? "game" : "games"}`} games={data.games} layout="grid" />
        ) : (
          <p className="rounded-2xl border border-white/10 p-8 text-center text-muted">
            No {c.name.toLowerCase()} games yet. <Link href="/games" className="text-gold underline">See all games</Link>
          </p>
        )}
      </div>
    </div>
  );
}
