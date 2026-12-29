import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { ChevronRight, Monitor, Smartphone } from "lucide-react";
import { GameRow } from "@/components/games/GameRow";
import { GameSearchBox } from "@/components/games/GameSearchBox";
import { GameStage } from "@/components/games/GameStage";
import { GameThumb } from "@/components/games/GameThumb";
import { FaqList } from "@/components/site/FaqList";
import { JsonLd } from "@/components/site/JsonLd";
import { GAMES_BRAND, categoryHref, gameHref } from "@/lib/games/catalog";
import { getGamePage, type GameDetail } from "@/lib/games/queries";
import { absolute, buildMetadata } from "@/lib/seo";

type Props = { params: Promise<{ category: string; slug: string }>; searchParams: Promise<{ room?: string }> };

const NETWORKS: Record<string, string> = { GAMEDISTRIBUTION: "GameDistribution", GAMEPIX: "GamePix", GAMEMONETIZE: "GameMonetize" };

/** Where the game runs: originals on this site (an online room code is passed through), network games at their embed URL. */
function playSrc(g: GameDetail, room?: string) {
  if (g.original && g.playUrl?.startsWith("/games/")) {
    return room && /^[A-Za-z0-9]{5}$/.test(room) ? `${g.playUrl}?room=${room.toUpperCase()}` : g.playUrl;
  }
  if (!g.original && g.embedUrl && /^https:\/\//.test(g.embedUrl)) return g.embedUrl;
  return null;
}

function faqsFor(g: GameDetail) {
  return [
    ...g.faqs.map((f) => ({ question: f.q, answer: f.a })),
    { question: `Is ${g.title} free to play?`, answer: `Yes. ${g.title} is free to play in your browser on ${GAMES_BRAND}, with no download and no account.` },
    {
      question: `Can I play ${g.title} on my phone?`,
      answer: g.mobile
        ? `Yes. ${g.title} works on phones and tablets as well as computers.${g.orientation === "LANDSCAPE" ? " Turn your device sideways for the best view." : ""}`
        : `${g.title} is made for a computer with a keyboard and mouse, so it may not work well on a touch screen.`,
    },
    ...(g.original
      ? [{ question: `Can I play ${g.title} with friends?`, answer: "Yes. Choose 2 Players to share one screen, or Online to create a room and send your friends the room code." }]
      : []),
  ];
}

export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  const data = await getGamePage(slug);
  if (!data) return {};
  const g = data.game;
  const short = g.description.length > 150 ? `${g.description.slice(0, 150).replace(/\s+\S*$/, "")}…` : g.description;
  return buildMetadata(gameHref(g), {
    title: `${g.title} — Play Free Online | ${GAMES_BRAND}`,
    description: `${short} Play ${g.title} free in your browser, no download.`,
  }, { seoTitle: g.seoTitle, seoDescription: g.seoDescription, ogImage: g.thumbnailUrl });
}

export default async function GamePage({ params, searchParams }: Props) {
  const [{ category, slug }, { room }] = await Promise.all([params, searchParams]);
  const data = await getGamePage(slug);
  if (!data) notFound();
  const { game: g, similar, moreFromCategory } = data;
  if (g.category !== category) permanentRedirect(gameHref(g));
  const src = playSrc(g, room);
  if (!src) notFound();

  const madeBy = g.developer || (g.original ? "Nuvsera Technology" : null);
  const network = NETWORKS[g.source];
  const videoGame = {
    "@context": "https://schema.org",
    "@type": "VideoGame",
    name: g.title,
    description: g.description,
    url: absolute(gameHref(g)),
    ...(g.thumbnailUrl ? { image: absolute(g.thumbnailUrl) } : {}),
    genre: g.categories.map((c) => c.name),
    gamePlatform: ["Web browser", ...(g.mobile ? ["Mobile web browser"] : [])],
    applicationCategory: "Game",
    operatingSystem: "Any",
    isAccessibleForFree: true,
    playMode: g.categories.some((c) => c.slug === "multiplayer" || c.slug === "2-player") ? ["SinglePlayer", "MultiPlayer"] : "SinglePlayer",
    ...(g.releasedAt ? { datePublished: g.releasedAt } : {}),
    ...(madeBy ? { author: { "@type": "Organization", name: madeBy } } : {}),
    publisher: { "@type": "Organization", name: "Nuvsera Technology Private Limited" },
  };
  const breadcrumb = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: GAMES_BRAND, item: absolute("/games") },
      { "@type": "ListItem", position: 2, name: g.categoryName, item: absolute(categoryHref(g.category)) },
      { "@type": "ListItem", position: 3, name: g.title, item: absolute(gameHref(g)) },
    ],
  };

  return (
    <>
      <JsonLd data={videoGame} />
      <JsonLd data={breadcrumb} />
      <div className="container-x pt-20 pb-20 sm:pt-28 lg:pt-32">
        <div className="mb-6 flex flex-col-reverse gap-4 sm:flex-row sm:items-center sm:justify-between">
        <nav aria-label="Breadcrumb" className="text-xs tracking-[0.14em] text-muted uppercase">
          <ol className="flex flex-wrap items-center gap-1.5">
            <li><Link href="/games" className="hover:text-gold">{GAMES_BRAND}</Link></li>
            <li aria-hidden><ChevronRight className="h-3 w-3" /></li>
            <li><Link href={categoryHref(g.category)} className="hover:text-gold">{g.categoryName}</Link></li>
            <li aria-hidden><ChevronRight className="h-3 w-3" /></li>
            <li aria-current="page" className="text-gold">{g.title}</li>
          </ol>
        </nav>
        <GameSearchBox className="w-full sm:w-80" />
      </div>

        <div className="grid gap-10 xl:grid-cols-[minmax(0,1fr)_17rem]">
          <div className="min-w-0">
            <GameStage
              game={{
                slug: g.slug, title: g.title, category: g.category, thumbnailUrl: g.thumbnailUrl, original: g.original, src,
                orientation: g.orientation, mobile: g.mobile, aspect: g.width && g.height ? g.width / g.height : 16 / 9,
                likes: g.likes, dislikes: g.dislikes, plays: g.plays,
              }}
            />

            <header className="mt-8">
              <div className="flex flex-wrap items-center gap-2">
                {g.original && <span className="rounded-full bg-gold px-2.5 py-0.5 text-[11px] font-bold tracking-[0.1em] text-navy">NUVSERA ORIGINAL</span>}
                {g.categories.map((c) => (
                  <Link key={c.slug} href={categoryHref(c.slug)} className="inline-flex min-h-8 items-center rounded-full border border-white/10 px-3 text-xs text-ivory hover:border-gold/60 hover:text-gold">{c.name}</Link>
                ))}
              </div>
              <h1 className="mt-4 font-display text-3xl tracking-[0.05em] text-ivory sm:text-4xl">{g.title}</h1>
              {madeBy && <p className="mt-2 text-sm text-muted">By {madeBy}{network ? ` · Published via ${network}` : ""}</p>}
            </header>

            <div className="mt-6 grid gap-10 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
              <div>
                <p className="leading-7 text-ivory/90">{g.description}</p>
                {g.instructions && (
                  <>
                    <h2 className="mt-8 font-display text-xl tracking-[0.05em] text-ivory">How to play</h2>
                    <p className="mt-3 leading-7 text-muted">{g.instructions}</p>
                  </>
                )}
                {g.controls.length > 0 && (
                  <>
                    <h2 className="mt-8 font-display text-xl tracking-[0.05em] text-ivory">Controls</h2>
                    <table className="mt-3 w-full text-left text-sm">
                      <caption className="sr-only">Controls for {g.title}</caption>
                      <thead><tr className="border-b border-white/10 text-muted"><th scope="col" className="py-2 pr-4 font-medium">Key</th><th scope="col" className="py-2 font-medium">Action</th></tr></thead>
                      <tbody>
                        {g.controls.map((c) => (
                          <tr key={c.keys + c.action} className="border-b border-white/[0.06]">
                            <td className="py-2.5 pr-4"><kbd className="rounded-md border border-white/15 bg-white/[0.06] px-2 py-0.5 font-sans text-xs text-ivory">{c.keys}</kbd></td>
                            <td className="py-2.5 text-ivory/90">{c.action}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </>
                )}
              </div>
              <aside aria-label="Game details">
                <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-3 rounded-2xl border border-white/[0.07] bg-white/[0.02] p-5 text-sm">
                  {madeBy && <><dt className="text-muted">Developer</dt><dd className="text-ivory">{madeBy}</dd></>}
                  <dt className="text-muted">Category</dt>
                  <dd><Link href={categoryHref(g.category)} className="text-gold hover:underline">{g.categoryName}</Link></dd>
                  <dt className="text-muted">Platforms</dt>
                  <dd className="flex flex-wrap gap-3 text-ivory">
                    <span className="inline-flex items-center gap-1"><Monitor className="h-4 w-4" aria-hidden /> Computer</span>
                    {g.mobile && <span className="inline-flex items-center gap-1"><Smartphone className="h-4 w-4" aria-hidden /> Phone and tablet</span>}
                  </dd>
                  {g.releasedAt && (
                    <>
                      <dt className="text-muted">Released</dt>
                      <dd className="text-ivory"><time dateTime={g.releasedAt}>{new Date(g.releasedAt).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })}</time></dd>
                    </>
                  )}
                  <dt className="text-muted">Price</dt>
                  <dd className="text-ivory">Free</dd>
                  {g.orientation === "LANDSCAPE" && <><dt className="text-muted">Best played</dt><dd className="text-ivory">Landscape (sideways)</dd></>}
                </dl>
              </aside>
            </div>
          </div>

          {similar.length > 0 && (
            <aside aria-labelledby="similar-heading" className="hidden xl:block">
              <h2 id="similar-heading" className="font-display text-lg tracking-[0.06em] text-ivory">Similar games</h2>
              <ul className="mt-4 grid gap-2">
                {similar.slice(0, 8).map((s) => (
                  <li key={s.slug}>
                    <Link href={gameHref(s)} data-game={JSON.stringify({ slug: s.slug, title: s.title, href: gameHref(s), thumb: s.thumbnailUrl, category: s.category })}
                      className="group flex items-center gap-3 rounded-xl p-1.5 hover:bg-white/[0.04]">
                      <span className="block aspect-[4/3] w-24 flex-none overflow-hidden rounded-lg border border-white/[0.07]">
                        <GameThumb slug={s.slug} title="" category={s.category} src={s.thumbnailUrl} />
                      </span>
                      <span className="min-w-0">
                        <span className="line-clamp-2 text-sm font-semibold text-ivory group-hover:text-gold">{s.title}</span>
                        <span className="text-xs text-muted">{s.categoryName}</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </aside>
          )}
        </div>

        <div className="xl:hidden">
          <GameRow id="similar-row" title="Similar games" games={similar} />
        </div>
        <GameRow id="more-heading" title={`More ${g.categoryName.toLowerCase()} games`} games={moreFromCategory} moreHref={categoryHref(g.category)} />

        <section aria-labelledby="about-game" className="mt-20 grid gap-10 border-t border-gold/15 pt-12 lg:grid-cols-[1fr_1.2fr]">
          <div>
            <h2 id="about-game" className="font-display text-2xl tracking-[0.05em] text-ivory">About {g.title}</h2>
            <div className="mt-4 space-y-3 text-sm leading-7 text-muted">
              <p>
                {g.title} is a free online {g.categoryName.toLowerCase()} game{madeBy ? ` by ${madeBy}` : ""}. It runs in your browser
                {g.mobile ? " on phones, tablets and computers" : " on a computer"}, with no download and no account.
              </p>
              <p>
                Like it? Press Like so more players find it, share it with friends, or try more{" "}
                <Link href={categoryHref(g.category)} className="text-gold underline underline-offset-4">{g.categoryName.toLowerCase()} games</Link>.
                {network && ` ${g.title} is shown here through ${network}, which licenses games to sites like ours.`}
              </p>
            </div>
          </div>
          <div>
            <h2 className="sr-only">Questions about {g.title}</h2>
            <FaqList items={faqsFor(g)} />
          </div>
        </section>
      </div>
    </>
  );
}
