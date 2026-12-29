import { notFound, permanentRedirect, redirect } from "next/navigation";
import { getGameRoute } from "@/lib/games/queries";

// Game URL: /games/<category>/<slug>, e.g. /games/racing/neon-rush.
// For now this sends Nuvsera Originals to the page that runs them (e.g. /games/neon-rush).
// The full game page (player, Like/Dislike, Share, Report, controls, similar games) replaces this in the next step.
export default async function GameRoute({ params }: { params: Promise<{ category: string; slug: string }> }) {
  const { category, slug } = await params;
  const game = await getGameRoute(slug);
  if (!game) notFound();
  const primary = game.primaryCategory?.slug ?? "casual";
  if (primary !== category) permanentRedirect(`/games/${primary}/${game.slug}`);
  if (game.source === "ORIGINAL" && game.playUrl?.startsWith("/")) redirect(game.playUrl);
  notFound();
}
