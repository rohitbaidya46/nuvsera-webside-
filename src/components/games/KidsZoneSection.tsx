import { ArrowRight, Baby, ShieldCheck } from "lucide-react";

/**
 * The Kids Zone section on the Games page: our four learning games for ages 3 to 6.
 * The games are static pages in public/games/kids-zone/, so these are plain links (no
 * client-side routing). The Kids Zone itself has no ads, purchases, chat, logins or tracking.
 */
const KIDS_GAMES = [
  { slug: "bubblo", name: "Bubblo's Bubble Zoo", skill: "Numbers and counting", guide: "with Bubblo the whale", image: "/images/games/kids-zone.jpg" },
  { slug: "shapes", name: "Pip's Shape Garden", skill: "Shapes", guide: "with Pip the hedgehog", image: "/images/games/kids-shapes.jpg" },
  { slug: "colours", name: "Dot's Colour Splash", skill: "Colours", guide: "with Dot the chameleon", image: "/images/games/kids-colours.jpg" },
  { slug: "letters", name: "Lumo's Letter Lanterns", skill: "First letters (English, हिन्दी, বাংলা)", guide: "with Lumo the firefly", image: "/images/games/kids-letters.jpg" },
] as const;

const PROMISES = ["No ads", "No purchases", "No chat or login", "No data collected", "Works offline"];

export function KidsZoneSection() {
  return (
    <section aria-labelledby="kids-zone-heading" className="mt-14 overflow-hidden rounded-3xl bg-gradient-to-br from-[#bfe9ff] via-[#e9f8ff] to-[#ffeef5] p-5 text-[#1d2a44] sm:p-8">
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.2em] text-[#2f6fe0]">
            <Baby className="h-4 w-4" aria-hidden /> Ages 3 to 6
          </p>
          <h2 id="kids-zone-heading" className="mt-2 font-display text-2xl tracking-[0.05em] sm:text-3xl">Kids Zone</h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-[#4b5a75]">
            Four free 3D learning games for young children. No reading needed: every step is spoken in English, Hindi or Bengali
            and shown with big pictures. There is no losing and no timer, and every level ends with a star.
          </p>
        </div>
        <a href="/games/kids-zone" className="inline-flex flex-none items-center gap-2 self-start rounded-full bg-[#4cd07d] px-5 py-3 text-sm font-bold text-white shadow-md transition hover:brightness-105 md:self-auto">
          Open the Kids Zone <ArrowRight className="h-4 w-4" aria-hidden />
        </a>
      </div>

      <ul className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {KIDS_GAMES.map((g) => (
          <li key={g.slug}>
            <a href={`/games/kids-zone/${g.slug}`} className="group block overflow-hidden rounded-2xl bg-white shadow-md transition hover:-translate-y-0.5 hover:shadow-lg focus-visible:outline-3 focus-visible:outline-[#2f6fe0]">
              <div className="aspect-video overflow-hidden">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={g.image} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover transition group-hover:scale-105" />
              </div>
              <div className="p-3 sm:p-4">
                <h3 className="text-sm font-bold sm:text-base">{g.name}</h3>
                <p className="mt-0.5 text-xs text-[#4b5a75] sm:text-sm">{g.skill} {g.guide}</p>
              </div>
            </a>
          </li>
        ))}
      </ul>

      <p className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs font-semibold text-[#2f6e4a]">
        <ShieldCheck className="h-4 w-4" aria-hidden />
        {PROMISES.map((p) => <span key={p}>{p}</span>)}
        <span className="font-normal text-[#4b5a75]">Grown-ups: hold the lock button for 3 seconds for settings and break reminders.</span>
      </p>
    </section>
  );
}
