# Whatstat — Spotify Wrapped for your WhatsApp chats

Turn an exported WhatsApp chat into a swipeable, shareable year in review — **100% on your
device**. No server, no uploads, no accounts, no analytics. The production build ships a
Content-Security-Policy with `connect-src 'none'`, so the browser refuses fetch, XHR, WebSocket,
EventSource and beacon requests from the page; the page's own HTML, CSS, JS and fonts are the
only requests it makes, and `connect-src` does not govern navigations.

## Why manual export?

WhatsApp has no public API for personal chat history. The WhatsApp Business Platform is only
for business messaging, and unofficial clients violate WhatsApp's terms. Exporting your own
chat with WhatsApp's **Export chat** feature (a `.txt` or `.zip` you already own) is the
legitimate path — Whatstat parses that file locally.

## Features

- **Ingest** (`src/core/ingest`): Android & Web text exports, iOS bracket exports, 12h/24h
  clocks (incl. U+202F), day-first/month-first/year-first dates, `.zip` archives (media entries
  ignored), multiline messages, system messages, media placeholders, deleted messages, links,
  out-of-order repair, warnings for partial/unreadable exports.
- **Analysis** (`src/core/analysis`): totals, sent vs received, words/characters, top 50 words
  (English + Hindi/Hinglish stopwords; participant names typed or @mentioned are excluded), top
  emojis (grapheme-correct), curated + chat-mined
  phrases (repeated 2–5 word combos, top 50), hour /
  weekday / month rhythms, busiest day, streaks, silences, reply times, sessions, double texts,
  media breakdown, per-participant stats, and a deterministic **archetype**. WhatsApp notices
  (deleted / edited / encrypted / media placeholders) are kept out of every expression list.
- **Report picks**: in the report section you choose which words (up to 6) and phrases (the
  highest-ranked kept one becomes the caption) appear on the story cards; the choice is saved
  on the summary in the on-device library.
- **Spectator**: choose Spectator in the review step when you never sent a message in a chat. The
  report records `spectator: true`; the balance card shows a spectator split, the connection card
  shows no personal reply time, chat-wide cards switch to the chat's voice, and the archetype
  becomes The Spectator.
- **Story & share cards**: full-screen swipeable/clickable story deck, plus on-device Canvas 2D
  rendering of PNGs in story (1080×1920), square (1080×1080) and poster (1080×1350) formats.
  Native share sheet on touch devices, download on desktop.
- **Library & comparisons**: Wrapped summaries are persisted in IndexedDB by default — chat
  title, participant names, counts and timings, top words (up to 50), top phrases (up to 50),
  top emojis (up to 12), and the archetype; never whole messages — with per-summary delete and
  reset-all. Compare chats side by side and see year-over-year deltas for the same chat.
- **Privacy by architecture**: static export, zero third-party runtime assets (self-hosted
  fonts), no cookies/localStorage, live Privacy Ledger counter, `/privacy` and `/how-to-export`
  pages, incident-safe CSP in production.

## Design system (Hallmark · Afterglow theme)

The UI follows the Hallmark **Afterglow** theme: a deep aubergine ground with bone ink, lit by
two allowed ramps — **Solar Flare** (ember → magenta) and **Acid Arc** (lime → amber) — plus a
neutral chrome ramp, all under one static grain family. Body text always sits on solid
aubergine, bone or smoked wells, never on a gradient. No purple-blue, purple-pink or cyan-on-dark
ramps.

- **Surfaces**: `.well` / `.sheet` (solid lightness steps with a 1px inner-top edge) for reading
  surfaces — `.sheet` panels carry the same soft Afterglow glows as the ink card (`--grad-sheet`);
  `.plate` (Solar Flare) and `.plate-acid` (Acid Arc) for filled cards; `.stage` for the
  full-screen story deck. `.grain` adds the single noise overlay (0.085 page-wide, 0.13 on
  plates, 0.075 on dark ink cards). `.field` is the drifting decorative light field behind hero
  sections, the report body (stat tiles, rhythm panels, charts with warm `--grad-bar-*` fills)
  and the story stage.
- **Faces**: Syne 700/800 for display and figures, Geist for body, labels and controls.
  Self-hosted via `next/font` and read by the Canvas renderer through `--font-syne` /
  `--font-geist`.
- **Tokens**: `src/app/tokens.css` (OKLCH `@theme` tokens, ramps, scale, radii, shadows,
  durations, z-index) and `src/app/base.css` (base rules, `.grain`, `.grad-text`, `.field` and
  its drift). `src/app/globals.css` opens with the Hallmark stamp and holds the component recipes
  (`.btn`, `.plate`, `.well`, `.sheet`, `.field-ui`, `.tag`, `.skin-*`, `.wrap`).
- **Card skins**: `solar`, `acid`, `ink`, `bone` are fill roles shared by the DOM story deck
  (`StoryCardView`) and the Canvas share renderer (`src/core/share/render.ts`), so what you see
  is what you export. Each skin is a base ramp lit by soft radial glows (`--grad-skin-*` in
  `tokens.css`, mirrored as `SKINS[*].glows`); `bone` is a cream → apricot → blush dawn gradient
  rather than flat white. Buttons inside a skin hero (`.skin-card .btn-*`) re-skin to
  `--skin-tag-bg` / `--skin-tag-ink` / `currentColor`, so they stay legible on every colour.
  Archetypes map to a skin in `src/core/story.ts`.
- **Motion**: `motion/react` drives view-triggered reveals, stat count-ups, chart/bar growth,
  story-card transitions and the share-tray expand; CSS drives ambient field drift and the
  story progress fill. Everything sits behind `prefers-reduced-motion` / `useReducedMotion()`,
  and exported PNGs stay static (with deterministic seeded grain).
- **Chrome**: a solid dark masthead with one gradient action; a colophon footer with grain;
  `.wrap` is the capped 1440px container (Tailwind's own `.container` utility is intentionally
  not used).
- **Check**: `node /Users/abhijitjena/.agents/skills/hallmark/scripts/sloplint.mjs src --genre playful --scope app --render --url http://localhost:3000/ ...`
  (needs `puppeteer-core` and Chrome). Current result: 0 FAIL, 0 WARN, 2 reflex notes (declared
  gradient word in the hero, ember/magenta plates under Afterglow). `.hallmark/` keeps render
  shots.

## Getting started

```bash
npm install
npm run dev        # http://localhost:3000
npm test           # Vitest: ingest / analysis / compare / story
npm run typecheck
npm run build      # static export into ./out
```

The production CSP is applied whenever `NODE_ENV=production` (so it is omitted in `next dev`
to let HMR websockets work). `next build` writes a fully static site to `out/`; `trailingSlash`
is enabled so every static host resolves `/app`, `/privacy`, `/how-to-export`.

## Deploy (Cloudflare, static-asset Worker)

The site is a pure static export — no server, no env vars. `npm run build` writes `out/`, and
`wrangler.toml` declares `out/` as a Workers **static-asset** bundle (`[assets] directory =
"./out"`, trailing-slash HTML handling, `404.html` fallback), so `npx wrangler deploy` uploads it.

- **Git (Workers Builds)**: connect the repo with build command `npm run build`; the deploy
  command stays the default `npx wrangler deploy`. Every push to `main` redeploys.
- **CLI**: `npm run deploy` — builds, then `npx wrangler deploy` (first run asks you to log in).
- `.nvmrc` pins Node 22 for the build.

`public/_headers` ships to `out/_headers`; static assets read it and send the same CSP as a real
header (plus `frame-ancestors 'none'`, `nosniff`, `no-referrer`, `Permissions-Policy`, COOP, HSTS)
and long-lived caching for `/_next/static/*`. Keep its CSP in sync with `PROD_CSP` in
`src/app/layout.tsx`. Host at a domain root (or custom domain): routes and the CSP `<meta>` use
absolute paths. (Legacy Cloudflare Pages projects work too: delete `wrangler.toml` and set build
command `npm run build` with output directory `out`.)

Local smoke test of the exported site: `python3 -m http.server -d out`, then open
`http://localhost:8000/` and `/app/`.

## Architecture

```
src/core/            framework-agnostic domain (pure, unit-tested)
  ingest/            Export Files → normalized Chats (the only place that knows WhatsApp formats)
  analysis/          Chat + Year Window + Me → Wrapped Report
  compare/           Wrapped Reports → library overview, two-chat & year-over-year comparisons
  story.ts           Wrapped Report → Story Cards + Afterglow skins (shared by DOM deck and Canvas)
  share/render.ts    Story Card → PNG Blob (Canvas 2D, grainy gradient plates, 3 formats)
  storage.ts         IndexedDB library (summaries only) + clear/delete
  types.ts, format.ts
src/components/      UI (landing, export guide, privacy, Wrapped studio, story deck, dashboard…)
src/lib/             file reading, share/download helpers, Privacy Ledger patch
src/app/             Next.js App Router pages, tokens.css, base.css, globals.css (static export)
public/samples/      Sample share-card WebPs used on the landing page (built from the demo chat)
public/_headers      Host headers for Cloudflare Pages / Netlify (CSP, security, caching)
.hallmark/           Hallmark before record and render screenshots
```

See `CONTEXT.md` for the domain glossary. Design notes:

- `ingest`, `analyzeChat` and the comparators are **deep modules** with small interfaces and no
  React/DOM dependencies; tests exercise them only through those interfaces.
- The same `StoryCard` view models feed the interactive story deck and the canvas image renderer,
  so what you see is what you share.
- Navigation uses plain `<a>` links deliberately: with `connect-src 'none'`, client-side RSC
  fetches would be blocked, so every page is a normal static document.

## Known limitations

- WhatsApp can cap export size (commonly cited around 40,000 messages) and Web/Desktop exports
  exclude view-once/disappearing messages; Whatstat surfaces warnings when data looks partial or
  out of order.
- Emoji glyphs in exported PNGs come from the user's system emoji font, so cards can differ
  slightly across operating systems.
- `Me` is guessed from the filename/participants and confirmed by the user; iOS display names
  for yourself depend on your address-book entry. In a chat where you never sent a message,
  pick Spectator in the review step.
- Timestamps are interpreted in the exporting device's local timezone (as written in the file).

Not affiliated with or endorsed by WhatsApp or Meta. "WhatsApp" is a trademark of Meta
Platforms, Inc.
