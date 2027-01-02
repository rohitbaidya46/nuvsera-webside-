#!/usr/bin/env bash
# Builds the web version of the game into the website at public/games/ludo (served at /games/ludo).
#
#   bash ludo/app/tool/build_site.sh
#
# Everything is served from our own domain: the CanvasKit renderer is bundled (no Google CDN) and
# the fonts are in the app's assets. Commit public/games/ludo after running this.
set -euo pipefail
cd "$(dirname "$0")/.."
OUT=../../public/games/ludo

flutter build web --release --no-web-resources-cdn --base-href /games/ludo/ --no-wasm-dry-run

rm -rf "$OUT"
mkdir -p "$OUT"
cp -r build/web/. "$OUT/"
# The JavaScript build only uses canvaskit/canvaskit.* and canvaskit/chromium/*. Drop the renderers
# for the WebAssembly build and the debug symbol maps (about 25 MB).
rm -rf "$OUT"/canvaskit/skwasm* "$OUT"/canvaskit/wimp* "$OUT"/canvaskit/webparagraph
find "$OUT" \( -name "*.symbols" -o -name "*.map" -o -name ".last_build_id" \) -delete
du -sh "$OUT"
