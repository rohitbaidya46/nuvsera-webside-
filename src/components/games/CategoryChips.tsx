import Link from "next/link";
import { categoryHref } from "@/lib/games/catalog";
import type { CategoryChip } from "@/lib/games/queries";
import { CategoryIcon } from "./icons";

/** The category chips under the carousel. Scrolls sideways on phones. */
export function CategoryChips({ categories, active }: { categories: CategoryChip[]; active?: string }) {
  return (
    <nav aria-label="Game categories" className="-mx-5 overflow-x-auto px-5 pb-2 [scrollbar-width:none] sm:mx-0 sm:px-0">
      <ul className="flex gap-2 sm:flex-wrap">
        {categories.map((c) => {
          const on = c.slug === active;
          return (
            <li key={c.slug} className="flex-none">
              <Link
                href={categoryHref(c.slug)}
                aria-current={on ? "page" : undefined}
                className={`inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-sm font-medium transition ${on
                  ? "border-gold bg-gold text-navy"
                  : "border-white/10 bg-white/[0.04] text-ivory hover:border-gold/60 hover:text-gold"}`}
              >
                <CategoryIcon name={c.icon} className="h-4 w-4" />
                {c.name}
                {c.count > 0 && <span className={`text-xs ${on ? "text-navy/70" : "text-muted"}`}>{c.count}</span>}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
