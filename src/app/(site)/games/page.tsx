import Link from "next/link";
import { ArrowRight, ShieldCheck } from "lucide-react";
import { CtaBanner } from "@/components/site/CtaBanner";
import { GamesGrid, HOW_TO_PLAY } from "@/components/site/GamesShowcase";
import { PageHero } from "@/components/site/PageHero";
import { SectionHeading } from "@/components/site/SectionHeading";
import { getPage } from "@/lib/content";
import { buildMetadata } from "@/lib/seo";

export async function generateMetadata() {
  return buildMetadata("/games", {
    title: "Game Play — Free Browser Games by Nuvsera Technology",
    description: "Play NEON RUSH and INDIAN FIRE free in your browser: race or fight alone, with a friend on the same screen, or online with friends using a room code. Built by Nuvsera Technology.",
  }, await getPage("games"));
}

export default async function GamesPage() {
  const page = await getPage("games");
  return (
    <>
      <PageHero
        eyebrow="Game Play"
        title={page?.title || "Play our games"}
        intro={page?.intro || "Two original 3D games built by our team. They run in the browser on a computer, tablet or phone, with nothing to install. Play alone, share one screen with a friend, or invite friends online with a room code."}
        crumbs={[{ href: "/games", label: "Games" }]}
      />

      <section className="section" aria-labelledby="games-heading">
        <div className="container-x">
          <h2 id="games-heading" className="sr-only">Games</h2>
          <GamesGrid />
        </div>
      </section>

      <section className="section bg-surface" aria-labelledby="how-heading">
        <div className="container-x">
          <SectionHeading id="how-heading" eyebrow="Play with friends" title="Three ways to play" />
          <ul className="mt-12 grid gap-5 md:grid-cols-3">
            {HOW_TO_PLAY.map(({ icon: Icon, title, text }) => (
              <li key={title} data-reveal className="card">
                <Icon className="h-7 w-7 text-gold" aria-hidden />
                <h3 className="mt-5 font-display text-lg tracking-[0.05em] text-ivory">{title}</h3>
                <p className="mt-2 text-sm leading-6 text-muted">{text}</p>
              </li>
            ))}
          </ul>
          <p data-reveal className="mt-10 flex max-w-3xl items-start gap-3 text-sm leading-6 text-muted">
            <ShieldCheck className="mt-0.5 h-5 w-5 flex-none text-gold" aria-hidden />
            The games are free, with no ads, purchases, prizes or betting, and no account needed. Online rooms keep only a display name you choose, and only while the room is open.
          </p>
        </div>
      </section>

      <section className="section" aria-labelledby="build-heading">
        <div className="container-x grid items-center gap-8 lg:grid-cols-[1.4fr_1fr]">
          <div data-reveal>
            <p className="eyebrow">Game development</p>
            <h2 id="build-heading" className="h-section mt-3 text-ivory">Want a game of your own?</h2>
            <p className="lead mt-4">We build 3D web games, multiplayer servers and interactive brand experiences, from idea to launch.</p>
          </div>
          <div data-reveal className="flex flex-col gap-3 sm:flex-row lg:justify-end">
            <Link href="/get-a-quote" className="btn-gold">Start a project <ArrowRight className="h-4 w-4" aria-hidden /></Link>
            <Link href="/contact" className="btn-outline">Talk to us</Link>
          </div>
        </div>
      </section>

      <CtaBanner />
    </>
  );
}
