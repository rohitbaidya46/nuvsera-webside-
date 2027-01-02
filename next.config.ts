import type { NextConfig } from "next";

const GAME_SLUGS = ["neon-rush", "indian-fire", "ridge-rush", "rcm", "kids-zone", "ludo"];
// Games inside the Kids Zone, served at /games/kids-zone/<game>.
const KIDS_GAMES = ["bubblo", "shapes", "colours", "letters"];

const nextConfig: NextConfig = {
  // NEXT_OUTPUT=standalone is set by the Dockerfile; Vercel uses its own output.
  output: process.env.NEXT_OUTPUT === "standalone" ? "standalone" : undefined,
  // Lets a second dev server run beside a production build (e.g. NEXT_DIST_DIR=.next-dev npm run dev -- -p 3001).
  distDir: process.env.NEXT_DIST_DIR || ".next",
  poweredByHeader: false,
  reactStrictMode: true,
  serverExternalPackages: ["sharp", "exceljs"],
  // exceljs pulls in packages that Node 22 loads via the "module-sync" export condition, which Next's
  // file tracer does not follow. Without this, standalone/Vercel builds crash on CSV/Excel export.
  outputFileTracingIncludes: {
    "/api/admin/**": ["./node_modules/generator-function/**/*", "./node_modules/async-function/**/*"],
  },
  // The browser games are static pages in public/games/<slug>/index.html; serve them at /games/<slug>.
  async rewrites() {
    return [
      ...GAME_SLUGS.map((slug) => ({ source: `/games/${slug}`, destination: `/games/${slug}/index.html` })),
      ...KIDS_GAMES.map((g) => ({ source: `/games/kids-zone/${g}`, destination: `/games/kids-zone/${g}/index.html` })),
    ];
  },
  async headers() {
    // CSP and the main security headers are set per request in src/middleware.ts.
    // The game pages under /games/<slug> skip the middleware (they are static files with inline scripts),
    // so they get their own fixed policy here. Online play connects back to this host at /game-ws.
    const isDev = process.env.NODE_ENV !== "production";
    const gameCsp = [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline'",
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: blob:",
      "font-src 'self'",
      `connect-src 'self' wss:${isDev ? " ws:" : ""}`,
      "frame-ancestors 'self'",
      "form-action 'self'",
      "base-uri 'self'",
      "object-src 'none'",
    ].join("; ");
    // Ludo is a Flutter web build: its renderer (CanvasKit) is WebAssembly, which needs 'wasm-unsafe-eval'.
    // That allows compiling WebAssembly only, not eval() of JavaScript. Everything still comes from 'self'.
    const ludoCsp = gameCsp.replace("script-src 'self' 'unsafe-inline'", "script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'");
    // Only the static game files: the portal pages (/games, /games/category/…, /games/<category>/<slug>) are Next.js
    // pages and keep the per-request nonce CSP from the middleware.
    const staticGames = `:dir(${[...GAME_SLUGS.filter((g) => g !== "ludo"), "lib"].join("|")})`;
    return [
      ...[`/games/${staticGames}`, `/games/${staticGames}/:path*`, "/games/ludo", "/games/ludo/:path*"].map((source) => ({
        source,
        headers: [
          { key: "Content-Security-Policy", value: source.startsWith("/games/ludo") ? ludoCsp : gameCsp },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), gamepad=(self), fullscreen=(self)" },
          ...(isDev ? [] : [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" }]),
        ],
      })),
      // The Kids Zone offline worker lives in /games/kids-zone/ and controls /games/kids-zone and its games.
      { source: "/games/kids-zone/sw.js", headers: [{ key: "Service-Worker-Allowed", value: "/games/kids-zone" }, { key: "Cache-Control", value: "no-cache" }] },
      {
        source: "/media/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Cross-Origin-Resource-Policy", value: "same-site" },
        ],
      },
    ];
  },
};

export default nextConfig;
