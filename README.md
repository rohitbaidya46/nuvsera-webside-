# Nuvsera Technology — Corporate Website & Admin Panel

Source code for **nuvseratechnology.com**, the website of **Nuvsera Technology Private Limited**
(CIN U62013WB2025PTC283873 · GSTIN 19AAKCN9781A1Z2 · Udyam UDYAM-WB-10-0197639), the company that built and owns [NS Exchange](https://nsexchange.com).

**Design:** "Royal Crest": private-bank luxury meets deep-tech. Dark (#0A0E16), gold (#E3A93B) and ivory, Cinzel / Cormorant Garamond / Inter, a fully 3D and animated public site.

It contains:

- **Public website**: Home, About, Services (overview + 5 detail pages), NS Exchange, Portfolio, Our Process, Careers (job list + application form), Insights/blog, Contact, a 4-step Get-a-Quote wizard, Privacy Policy, Terms & Conditions, Cookie Policy, Refund & Cancellation Policy, a thank-you page and a 404 page.
- **3D & motion**: React Three Fiber scenes (gold crest hero with a cinematic first-visit intro and bloom, glass blockchain blocks, circuit shield, devices, coin stack + chart hologram, technology orbit), GSAP ScrollTrigger pinned scenes and horizontal timeline, Lenis smooth scrolling, custom cursor, gold particle parallax, magnetic buttons, tilt cards, line-by-line text reveals, page transitions and a crest preloader. Three quality tiers with still-image fallbacks; reduced motion is respected. See [docs/3D_ASSETS.md](docs/3D_ASSETS.md) for Tripo AI prompts and how to upload GLB models.
- **Lead capture**: a sticky "Get a Quote" button, WhatsApp and click-to-call buttons, a contact form with file upload, the quote wizard, a newsletter sign-up (double opt-in) and lead-source tracking (UTM parameters, gclid/gbraid/wbraid, li_fat_id, referrer, landing page). Every submission is saved, emailed to the team, and answered with an automatic thank-you email.
- **Admin panel** (`/admin`): 2FA, 4 roles, dashboard (leads, cookieless visitor counts, top pages), leads CRM (form leads + WhatsApp/call click enquiries, CSV/Excel export), a CMS for every content type, media library (images and .glb 3D models), per-page SEO, settings (phone, emails, address, social links, 3D models in one place), users, audit log and backups.

| | |
|---|---|
| Framework | Next.js 15 (App Router, server components, SSR) + TypeScript + Tailwind CSS 4 |
| 3D & motion | three.js + React Three Fiber + drei + postprocessing, GSAP + ScrollTrigger, Lenis, Framer Motion |
| Database | PostgreSQL 14+ with Prisma ORM 6 |
| Auth | Custom session auth (bcrypt + DB-backed sessions + TOTP 2FA). See [Why not NextAuth?](#why-custom-auth-instead-of-nextauth) |
| Email | SMTP via Nodemailer. Works with Amazon SES, Brevo, Zoho or Google Workspace |
| Files | Local disk / Docker volume, or Amazon S3 |
| Spam | hCaptcha + honeypot + timing check + PostgreSQL rate limiting + server-side validation |

---

## 0. Run it on your own computer (Windows, macOS or Linux) — easiest path

1. Install **Node.js 22 LTS** from https://nodejs.org (accept the defaults).
2. Install **PostgreSQL 16** from https://www.postgresql.org/download/ (on Windows use the EDB installer). During installation, **choose a password for the `postgres` user and write it down**. Keep the port as 5432.
3. Unzip this project, open the folder, and open a terminal there (Windows: click the address bar of the folder window, type `cmd`, press Enter).
4. Run these commands one at a time:

   ```bash
   npm ci
   ```

   ```bash
   npm run setup
   ```

   (asks for the PostgreSQL password from step 2 and creates `.env` with new security keys)

   ```bash
   npm run db:migrate
   ```

   ```bash
   npm run db:seed
   ```

   (**copy the temporary admin password it prints** — it is shown only once)

   ```bash
   npm run dev
   ```

5. Keep that terminal open and visit **http://localhost:3000** (website) and **http://localhost:3000/admin** (admin panel). On first admin sign-in, scan the QR code with an authenticator app on your phone and choose a new password.

To stop the site press `Ctrl + C` in the terminal; to start it again later, run `npm run dev` in the same folder.

## 1. Quick start (local development)

Requirements: Node.js 20.12+ (22 LTS recommended) and PostgreSQL 14+.

```bash
npm ci
```

```bash
cp .env.example .env
```

Edit `.env` and set at least `DATABASE_URL`, `APP_URL=http://localhost:3000`, `APP_SECRET`, `ENCRYPTION_KEY` and `CRON_SECRET`.

```bash
npx prisma migrate deploy
```

```bash
npm run db:seed
```

The seed adds placeholder content and the first Super Admin. If `SEED_ADMIN_PASSWORD` is blank, it prints a temporary password once.

```bash
npm run dev
```

Open http://localhost:3000 and http://localhost:3000/admin. On first sign-in you must set up two-factor authentication (Google Authenticator, Microsoft Authenticator, Authy and similar apps work) and choose a new password.

In development, if SMTP isn't configured, emails are printed to the console. If hCaptcha keys aren't set, the captcha is skipped (a warning is logged in production).

### Useful scripts

| Command | Purpose |
|---|---|
| `npm run dev` / `build` / `start` | Develop / build / serve |
| `npm run typecheck` | TypeScript check |
| `npm run db:migrate` | Apply migrations (`prisma migrate deploy`) |
| `npm run db:seed` | Seed placeholder content and the first admin (safe to re-run) |
| `npm run create-admin -- "Name" email@x.com SUPER_ADMIN` | Create a user and print a password-setup link |
| `npm run backup` | Run an encrypted application backup from the CLI |
| `npm run backup:decrypt -- file.json.gz.enc` | Decrypt a backup (needs `ENCRYPTION_KEY`) |
| `npm run test:smoke` | End-to-end smoke test against a running instance (see `docs/TEST_CHECKLIST.md`) |

---

## 2. Before you deploy (business set-up)

Register **every** account in the name of **Nuvsera Technology Private Limited**, using a company-controlled
email address such as `it@nuvseratechnology.com`, never a personal one. Turn on 2FA on each account and keep the credentials in a company password manager.

| Account | Notes |
|---|---|
| Domain registrar (nuvseratechnology.com) | Registrant organisation: Nuvsera Technology Private Limited. Turn on registrar lock. |
| Hosting: Vercel (Team) **or** AWS (Organisation) | Billing in the company name with the GSTIN on invoices. |
| Managed PostgreSQL | Neon, Supabase, Amazon RDS (ap-south-1 Mumbai) or similar. Turn on automated backups / point-in-time recovery. |
| Amazon SES or Brevo | Verify the domain and add SPF, DKIM and DMARC DNS records. |
| hCaptcha | Add the production domain. |
| Google Analytics 4, Google Ads, LinkedIn Campaign Manager | Company Google / LinkedIn business accounts. |
| Git repository (GitHub/GitLab organisation) | Owned by the company organisation, with branch protection on `main`. |
| Amazon S3 (if used) | Private bucket, Block Public Access ON, SSE enabled. |

Legal review: the Privacy Policy, Terms & Conditions (payment and delivery policy) and Refund Policy are professionally drafted starting points. **Have them reviewed by your legal counsel**, and replace the `[PLACEHOLDER]` items (Grievance Officer name, NS Exchange regulatory status, CERT-In empanelment) before launch.

---

## 3. Deploying to Vercel (code on GitHub, automatic deploys)

Every push to the `main` branch on GitHub redeploys the site automatically. No command line is needed.

1. **Database:** create a free PostgreSQL project at **neon.tech** (region: AWS Asia Pacific, Mumbai or Singapore). Copy the connection string; use the *direct* (not "pooled") one.
2. **Vercel:** sign in at **vercel.com** with GitHub → **Add New → Project** → import this repository. Leave the build settings at their defaults; the `vercel-build` script in `package.json` is picked up automatically.
3. Before clicking **Deploy**, open **Environment Variables** and add:

   | Name | Value |
   |---|---|
   | `DATABASE_URL` | the Neon connection string |
   | `APP_SECRET` | a random string of 48+ characters |
   | `ENCRYPTION_KEY` | 64 hex characters (`openssl rand -hex 32`). **Back it up**: losing it makes 2FA enrolments and backups unreadable |
   | `CRON_SECRET` | a random string |
   | `SEED_ADMIN_EMAIL` | email address for the first admin login |
   | `SEED_ADMIN_PASSWORD` | a temporary password; you must change it at first login |

   Optional now, recommended before launch: `SITE_INDEXABLE=true` (Production only, once on the real domain), `NEXT_PUBLIC_HCAPTCHA_SITE_KEY` + `HCAPTCHA_SECRET`, and SMTP details (or set SMTP later in Admin → Site settings).
4. Click **Deploy**. Each build automatically applies database migrations and seeds placeholder content plus the first admin (it never overwrites existing content).
5. Open `https://<project>.vercel.app/admin`, sign in, set up 2FA and change the password.
6. **Domain:** Project → **Settings → Domains** → add `nuvseratechnology.com` and `www.nuvseratechnology.com`, then add the DNS records Vercel shows at your domain registrar. HTTPS is issued automatically. Once the domain works, set `APP_URL=https://nuvseratechnology.com` and redeploy.

Notes:
- **Uploads** (CVs, attachments, images) are stored in the database on Vercel (`STORAGE_DRIVER=database`, the default there), so no extra storage account is needed. For high volumes, switch to S3 (`STORAGE_DRIVER=s3` + S3 variables).
- **Scheduled jobs** (`vercel.json`): encrypted backup daily at 02:30 IST, and follow-up reminder emails daily at 09:00 IST. The free Hobby plan allows only daily jobs; on Pro you can change reminders to every 15 minutes (`*/15 * * * *`).
- `APP_URL` defaults to the Vercel production address when not set.

## 4a. Deploying to your own VPS: one command (Ubuntu 22.04/24.04 or Debian 12)

Needs a VPS with at least 1 vCPU, 2 GB RAM and 20 GB disk. The installer adds swap automatically on small servers.

1. At your domain registrar, create **A records** pointing `@` and `www` to the VPS IP address.
2. Create a read-only GitHub token: GitHub → **Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token**. Set *Repository access* to **Only select repositories → nuvsera-webside-**, and *Permissions → Contents* to **Read-only**.
3. Log in to the VPS as root and run (replace `YOUR_TOKEN`):

   ```bash
   git clone https://YOUR_TOKEN@github.com/rohitbaidya46/nuvsera-webside-.git /opt/nuvsera && bash /opt/nuvsera/deploy/install.sh
   ```

   If the repository is public, `git clone https://github.com/rohitbaidya46/nuvsera-webside-.git /opt/nuvsera` works without a token.

4. Answer two questions: your domain, and the admin email. About 10 minutes later the installer prints the website address, the admin address and a **temporary admin password**.

**Server already hosting another website?** The installer detects it and never disturbs it. With **nginx** or **Apache**, it adds `nuvseratechnology.com` as an extra site: the configuration is validated before reloading and rolled back automatically on any error, and a free Let's Encrypt certificate is requested for the new domain only. With any other web server, it leaves ports 80/443 alone and runs the site on a private port, printing the one remaining step. In these cases the firewall is not changed.

On a dedicated server, it installs Docker, the website, PostgreSQL, **Caddy** (automatic HTTPS certificates and renewal, www → main domain redirect), scheduled jobs, nightly database dumps in `/opt/nuvsera/backups`, and a firewall that allows only SSH, HTTP and HTTPS. All secrets are generated on the server and stored in `/opt/nuvsera/.env` (root-only).

- **Update** after new code is pushed to GitHub: `sudo bash /opt/nuvsera/deploy/update.sh`. It takes a database backup first.
- **Logs:** `cd /opt/nuvsera && sudo docker compose logs -f app`
- **Token:** it is stored in `/opt/nuvsera/.git/config` so `update.sh` can pull new code. It is read-only and limited to this repository; revoke it in GitHub at any time.
- **Email and captcha:** set SMTP in Admin → Site settings. For hCaptcha, add the keys to `.env` and run `update.sh`.

## 4. Deploying to AWS (or any VM) with Docker (manual)

```bash
cp .env.example .env
```

Fill in `.env`, including `POSTGRES_PASSWORD`. Keep `STORAGE_DRIVER=local`: uploads go to the `uploads` volume.

```bash
docker compose --profile tools run --rm migrate
```

This creates the tables and seeds placeholder content and the first admin.

```bash
docker compose up -d --build
```

The stack has these services:
- `app`: the Next.js standalone server on `127.0.0.1:3000`, running as a non-root user
- `db`: PostgreSQL 16 (on AWS you may use RDS instead; point `DATABASE_URL` at it and remove `db`)
- `scheduler`: calls `/api/cron/reminders` every 15 minutes and `/api/cron/backup` daily
- `db-backup`: nightly `pg_dump` to `./backups`, kept for 14 days. Sync this folder to S3 or another off-site store.

Put a TLS reverse proxy in front. A minimal **Caddyfile** that also handles HTTPS certificates automatically:

```
nuvseratechnology.com, www.nuvseratechnology.com {
  reverse_proxy 127.0.0.1:3000
}
```

On AWS, a typical set-up is: EC2 or ECS Fargate in `ap-south-1`, RDS PostgreSQL (Multi-AZ, automated backups), an S3 bucket for uploads, SES for email, and an ALB with an ACM certificate.

### Updating

The simplest way is `sudo bash deploy/update.sh`. By hand:

```bash
git pull
```

```bash
docker compose --profile tools build migrate
```

Rebuild the migrate image first: `run` reuses the old image otherwise, so new migrations would be skipped.

```bash
docker compose --profile tools run --rm migrate
```

```bash
docker compose up -d --build app
```

---

## 5. Restoring backups

There are two layers of backup:
1. **Database level** (recommended primary): RDS or Neon point-in-time recovery, or the nightly `pg_dump` files. Restore with:

   ```bash
   pg_restore -d "$DATABASE_URL" --clean --if-exists backups/nuvsera-YYYYMMDD-HHMM.dump
   ```

2. **Application level** (Admin → Backups): an encrypted JSON export of all tables, made daily. Download it, then decrypt with `npm run backup:decrypt -- file.json.gz.enc` (`ENCRYPTION_KEY` must be set). Use this for audits, for migrating, or for recovering individual records.

Also back up uploaded files: the S3 bucket (turn on versioning) or the `uploads` Docker volume.

---

## 6. Security overview

| Control | Where |
|---|---|
| HTTPS + HSTS (2 years, preload) | `src/middleware.ts` (production) |
| Strict nonce-based Content-Security-Policy, `frame-ancestors 'none'`, nosniff, Referrer-Policy, Permissions-Policy, COOP | `src/middleware.ts` |
| CSRF: SameSite=Lax cookies plus an Origin check on every state-changing `/api` request | `src/middleware.ts` |
| Passwords: bcrypt (cost 12), 12+ characters with complexity rules, forced change every 90 days, reuse of the current password blocked | `src/lib/auth.ts` |
| 2FA (TOTP, RFC 6238) required for every admin; secrets AES-256-GCM encrypted; 8 one-time recovery codes | `src/app/api/admin/auth/two-factor` |
| Account lock: 15 minutes after 5 failed password or 2FA attempts, with an email notification | `api/admin/auth/login` |
| Sessions: random 256-bit token, stored hashed, HttpOnly, `__Host-` prefix, 12 h absolute / 2 h idle, revocable | `src/lib/auth.ts` |
| Role and permission check at the top of **every** admin API and page (`requireApi` / `requireAdmin`) | `src/lib/permissions.ts` |
| Server-side validation (Zod) on every input; rich text sanitised with an allow-list; spreadsheet-formula injection neutralised in exports | `src/lib/validation.ts`, `src/lib/sanitize.ts`, `src/lib/admin/export.ts` |
| Uploads: extension **and** magic-byte check, 10 MB limit, private storage, downloads authenticated and audit-logged; images re-encoded to WebP (strips EXIF/GPS) | `src/lib/uploads.ts`, `api/admin/media` |
| Rate limiting (PostgreSQL-backed, works across instances) on forms, login, 2FA and password reset | `src/lib/rate-limit.ts` |
| No user enumeration (same response and timing for unknown accounts) | login and forgot-password routes |
| Audit log of logins, changes, exports and downloads | `src/lib/audit.ts` |
| Secrets only in environment variables; the SMTP password entered in the admin panel is encrypted at rest | `.env.example`, `src/lib/settings.ts` |
| Data minimisation: IP addresses stored only as keyed hashes on public submissions | `src/lib/crypto.ts` |

### Why custom auth instead of NextAuth?
The requirements call for password + TOTP 2FA, forced 90-day rotation, lockout and server-side session revocation. NextAuth's Credentials provider supports none of these out of the box, and it discourages database sessions with credentials. A small, audited, database-session implementation (`src/lib/auth.ts`, ~150 lines) is easier to reason about and to review.

## 7. Privacy & DPDP Act 2023

- Cookie banner: **Accept all / Reject all / Settings**, with equal prominence. No analytics or ad tags load until consent is given (Google Consent Mode v2 defaults to denied). Users can withdraw consent at any time from "Cookie settings" in the footer.
- Each consent decision is recorded (an anonymous ID, the categories chosen, the policy version, a timestamp and a hashed IP) in `ConsentRecord`.
- Forms need explicit consent, and the consent time is stored with each lead. The newsletter uses double opt-in with one-click unsubscribe.
- The privacy policy covers purposes, Data Principal rights, the Grievance Officer, retention, and cross-border transfer.

## 8. Project structure

```
prisma/               schema.prisma, migrations, seed.ts, seed-data/ (original copy for services, pages, legal)
src/middleware.ts     CSP nonce, security headers, CSRF origin check, admin gate
src/app/(site)/       public pages
src/app/admin/        admin login/2FA pages and (panel)/ authenticated screens
src/app/api/          public form APIs, admin APIs, cron endpoints
src/components/site/  header, footer, forms, consent manager, sections
src/components/three/ 3D scenes, quality tiers, GLB loading (see docs/3D_ASSETS.md)
src/components/experience/  smooth scroll, cursor, transitions, reveals, cookieless analytics
public/images/3d/     still-image fallbacks for the 3D models (scripts/render-stills.mjs)
public/draco/         self-hosted Draco decoder for compressed GLB models
src/components/admin/ admin UI (generic content form, CRM, editor, media)
src/lib/              auth, permissions, settings, storage, email, validation, backup, etc.
src/lib/admin/resources.ts  declarative definitions of all CMS content types (add a field here → it appears in the admin)
docs/                 ADMIN_GUIDE.md, TEST_CHECKLIST.md, 3D_ASSETS.md
tests/smoke.ts        automated end-to-end smoke test
```

## 8b. Browser games (Game Play section)

> The `/games` page is now the **Nuvsera Games** portal (categories, rows of games, licensed network games to come). See [docs/GAMES_PORTAL.md](docs/GAMES_PORTAL.md) for its structure, database schema and roadmap.

The site has a **Game Play** page at `/games` and a Game Play section on the home page. It shows four original games that run in the browser (three in 3D, one in 2D):

| Game | Page | Modes |
| --- | --- | --- |
| NEON RUSH (future city racer) | `/games/neon-rush` | Solo, 2 players on one screen, online race (2–4) |
| INDIAN FIRE (island battle royale) | `/games/indian-fire` | Battle royale against 29 bots (plane drop, loot, shrinking zone), practice against bots, 2 players on one screen, online deathmatch (2–8) |
| Kids Zone (ages 3–6) | `/games/kids-zone` | Four learning games: Bubblo's Bubble Zoo (counting 1–10), Pip's Shape Garden (shapes), Dot's Colour Splash (colours, each with its own shape for colourblind children) and Lumo's Letter Lanterns (first letters in English, Hindi and Bengali). Spoken instructions (English, Hindi, Bengali), no reading, no losing, no timers. No ads, purchases, chat, logins, trackers or data collection; a parent gate (hold 3 s + a sum) protects settings and the way out; works offline |
| Ludo Yaar | `/games/ludo` | Our own Ludo (Flutter + Flame web build from `ludo/app`): vs Computer (Easy, Medium, Hard), Pass & Play for up to 4, 2 vs 2 teams (Red+Yellow vs Green+Blue), Quick Ludo and a 10-minute Timer mode; house rules, 5 board themes, English, Hindi and Bengali. Rebuild with `bash ludo/app/tool/build_site.sh`. No real money or betting |
| RCM (first-person shooter, browser demo) | `/games/rcm` | Practice range (targets at 10–75 m, mantle course, slide lane), Bot Skirmish (waves of bots) and online Team Deathmatch (2–8, two teams, first to 30). The full game is the Unreal project in `unreal/rcm` |
| RIDGE RUSH (2D physics hill climb) | `/games/ridge-rush` | Endless hill climb in 5 worlds, levels, daily challenge, events; online race (2–4) through the Ridge Rush server on globalnftlegend.net |

- **The games** are static files in `public/games/<slug>/index.html`, with shared files in `public/games/lib/`: three.js r128 (MIT), Google Fonts files under the SIL Open Font License (see `OFL.txt`) and `netplay.js` (the online lobby). They load nothing from other sites.
- **Security headers:** the middleware skips `/games/*`. Instead, `next.config.ts` gives those pages a fixed Content-Security-Policy that allows only this site, plus `wss:` for online play.
- **Online play** uses the small WebSocket server in `game-server/` (Node + `ws`). It keeps rooms in memory only: no database, no accounts, no files. Players share a five-letter room code or an invite link (`/games/neon-rush?room=ABCDE`).

### Running it

```bash
cd game-server && npm ci && npm start        # listens on :8090
npm run dev                                  # the site; on localhost:3000 the games connect to ws://localhost:8090
cd game-server && npm test                   # server tests
```

**On the VPS (Docker):** `docker compose up -d --build` starts the `game` service as well. Caddy sends `/game-ws` to it, and everything else to the app. Only pages from `APP_URL` may connect; set `GAME_ALLOWED_ORIGINS` to allow more origins.

**On Vercel:** solo and same-screen play work there, but online play does not, because Vercel cannot host the WebSocket server. Run `game-server/` on any VPS, then add `<meta name="game-server" content="wss://your-host/game-ws">` to the two game pages.

### Cheating limits (read before running tournaments)

The server decides the things that matter. It checks room membership, who is host, when a match starts, finish order, health, eliminations and match end. For RCM it also owns teams, health regeneration, team score and spawn points, blocks friendly fire and hits during spawn protection, checks fire rate per weapon, and accepts a hit only if the target was at the reported point within the last 500 ms; it computes the damage from its own weapon table. It also rejects finishes that are too early, shots outside the fire rate or range, and hits on dead players. It caps message size and rate, connections per IP and the number of rooms, and refuses other origins.

Movement is still **reported by the clients**, and so is whether a shot hit (the server only checks the hit is plausible). A modified browser can therefore drive faster or aim better than a real player. That is fine for casual games with friends. Before running anything competitive, move the movement simulation and hit-scan onto the server. The games have no prizes, purchases, betting or ads.

## 9. Known limitations / next steps

- **Logo files**: the crest is drawn in code (`src/components/site/Logo.tsx`, `public/icon.svg`). When the official SVG/PNG logo files arrive, upload them in Admin → Media library and set *Logo* in Site settings, or replace those two files.
- **Tripo AI models** are not included yet: the site uses the built-in coded models until GLBs are uploaded (docs/3D_ASSETS.md).
- **Performance (measured locally, Lighthouse 12, production build, no GPU so 3D falls back to stills):** desktop Performance 100 / Accessibility 100 / Best Practices 100; mobile Performance 86, LCP 3.4 s simulated (0.3 s observed). SEO scores 100 once `SITE_INDEXABLE=true` on the live domain. Re-test on the live site with PageSpeed Insights.

- **Bengali / Hindi language toggle** (optional in the brief) is **not implemented**. The structure supports adding `next-intl` with `/bn` and `/hi` routes later, but professionally translated copy is needed first.
- Placeholder content (team, case studies, a draft blog post, a job) is **unpublished** by default. Statistics and testimonials stay hidden until real data is entered and approved.
- Uploaded images are served through `/media/*` by the app itself. On high-traffic deployments, put a CDN (CloudFront or Vercel's edge cache) in front; responses are already `immutable`-cacheable.
