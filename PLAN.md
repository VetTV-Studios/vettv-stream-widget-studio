# VetTV 24/7 Stream Widget Studio: PLAN (v1)

Local v1 prototype that generalizes `/workspace/vettv-gta6-tracker` into a creator studio. A creator picks a **template**, a **theme**, and fills in **inputs**. The studio then gives them a clean 1920×1080 `/widget?…` URL they can paste into an OBS Browser Source or an Upstream.so Stream Designer Browser layer.

## Stack
- **Next.js 16.4 (App Router, Turbopack) + React 19.2 + TypeScript.** No UI kit, no CSS framework, no font downloads. Styling is hand-written CSS plus original inline SVG (VetTV TV mark, palms, sun, grid).
- **Runtime dependencies:** `next`, `react`, `react-dom`. **Dev dependencies:** `typescript`, `@types/*`, `playwright-core` (drives the system `/usr/bin/google-chrome` for screenshots, with no browser download).
- **Tests:** Node's built-in `node:test` runner with native TS type-stripping (Node 24), so no Jest or Vitest.
- **Embedding:** `next.config.mjs` sends `Content-Security-Policy: frame-ancestors *` on every route (`/:path*`) and never sends `X-Frame-Options`. No cookies, banners, or popups.

## Layout
```
app/
  page.tsx                 Studio (/) → components/Studio.tsx (client)
  widget/page.tsx          /widget: decodes the query server-side, prefetches GitHub data (3.5s cap), renders <Widget>
  api/github-tracker/      GET ?repo=owner/repo (repeatable, max 6). Rate-limit-safe snapshot JSON
  api/feed/                GET ?url=… RSS/Atom proxy for the ticker (SSRF-guarded, 120s cache)
  globals.css widget.css   Studio styles / broadcast stage + 3 themes
components/
  Widget.tsx Chrome.tsx    1920×1080 stage (scale-to-fit if the viewport is smaller), header (brand, title, LIVE, CT clock, sync), disclaimer footer
  Backdrop.tsx Brand.tsx   Theme backdrops (synthwave / CRT / clean) + original VetTV mark
  templates/*.tsx          GithubTracker, Countdown, Ticker
  hooks.ts                 useNow (hydration-safe clock), usePoll (background poll, keeps last good data, no flicker)
lib/
  config.ts                WidgetConfig model, defaults, encodeConfig/decodeConfig, validation, CT (America/Chicago) helpers
  github.ts                github.com HTML/Atom parsers + tiered cache
  feed.ts                  RSS 2.0 / Atom parser
tests/                     config.test.ts, parse.test.ts (fixtures + live github.com), headers.test.mjs (boots `next start`)
scripts/screenshots.mjs    Headless Chrome capture + no-scroll/out-of-frame/console-error checks
screenshots/               Verified PNGs (kept outside .next/dist/build)
```

## URL scheme (`/widget?…`)
The URL is readable and stays compact because only non-default values are written. For example, the default GitHub tracker is just `/widget?t=github&th=synthwave`.

| key | meaning |
|---|---|
| `t` | `github` \| `countdown` \| `ticker` |
| `th` | `synthwave` \| `crt` \| `clean` |
| `title` `sub` `badge` `disc` | Title, subtitle, brand badge (≤16 chars), disclaimer |
| `r` | Refresh interval in seconds (clamped to 15–600, default 60) |
| `repo` (repeat) | GitHub `owner/repo` (validated, de-duplicated, max 6) |
| `to` `tag` `ms` (repeat) | Countdown target as CT wall time `YYYY-MM-DDTHH:mm`, tagline, milestones (`+done` / `-todo`) |
| `hl` `card` `item` (repeat), `feed` | Headlines, status cards `Label~Value~ok\|warn\|down\|info`, crawl items, RSS/Atom URL |

Everything is decoded on the server with length clamps, and invalid values fall back to defaults.

## Rate-limit safety (GitHub tracker)
- No REST API and no token. Data comes from the public `github.com/<o>/<r>/pulls?q=…` HTML (the embedded React JSON), the repo page (star count), and `releases.atom`.
- Each repo makes 6 lookups with tiered in-memory TTLs: merged-24h at 60s; open and opened-24h at 3 min; merged-total, stars and releases at 10 min. Repos are fetched one after another.
- The whole snapshot is held in memory for about 55s per repo set, and simultaneous requests share one fetch. If a refresh fails, the last good data is served with `stale:true`. A 403 or 429 from GitHub triggers a 5-minute cooldown.
- Responses carry `Cache-Control: public, s-maxage=60, stale-while-revalidate=60`, so on Vercel the CDN absorbs viewer fan-out. Each region does roughly one origin hit per minute.

## v1 scope (done)
- Studio: 3 templates, 3 themes, all inputs, a live scaled 16:9 iframe preview (debounced), a one-click **Copy 1080p Browser-Source URL** button (with a fallback when the clipboard API isn't available), and the studio URL syncs to `/?…` so a config can be shared or edited later.
- Widget: locked to 1920×1080 with `overflow:hidden` and no scrollbars, a pulsing LIVE badge, a CT clock, background refresh that updates in place (new feed rows flash once), and a disclaimer bar.
- Templates: GitHub Repo Tracker (stars, open/merged PRs, merged and opened in the last 24h, a 24h activity sparkline, latest drop, live feed, leader and totals), Release Countdown (D:HH:MM:SS, DST-aware CT target, milestone checklist with progress), and News/Status Ticker (rotating headline deck, status cards, breaking crawl, optional live RSS/Atom).

## v2 roadmap
1. More templates: Twitch/Kick/Rumble goal bars, a Steam/ProtonDB game card, a "now playing" card, a sponsor rotator, and stream schedule lower thirds.
2. Saved presets: short links (`/w/abc123`) backed by Vercel KV or Edge Config on the free tier, so URLs stay short.
3. Theme editor: accent colors, logo upload (creator-owned), font scale for 720p/1440p, and transparent-background mode for overlays.
4. Data: an optional read-only GitHub token through Vercel env for higher limits, GitHub Actions/CI status, and commit counts.
5. Hardening: DNS-resolved private-IP checks for the feed proxy, Playwright visual-regression baselines, and an a11y pass on the studio.

## Vercel deploy checklist (needs Vet's approval; not done in v1)
- [ ] Vet approves a production deploy. No repo creation or pushes without approval relayed by the lead.
- [ ] `vercel link` to a new free Hobby project (no paid add-ons), Framework preset Next.js, Node 22+.
- [ ] Turn **Deployment Protection / Vercel Authentication OFF** for production so OBS and Upstream get a public 200.
- [ ] `vercel deploy --prod`, then check: `curl -sI <url>/widget?t=github&th=synthwave` returns `200`, `content-security-policy: frame-ancestors *`, and no `x-frame-options`.
- [ ] `curl -sI <url>/api/github-tracker` returns `cache-control: public, s-maxage=60, stale-while-revalidate=60`.
- [ ] Load in an OBS Browser Source (1920×1080) and an Upstream Browser layer, and watch for 10+ minutes for refreshes without flicker.
- [ ] No secrets in the repo. Never use Vet's personal `gh` token. If a token is ever added, it must be a dedicated fine-grained read-only token in Vercel env.

## Local commands
```
npm install            # ~360 MB node_modules (see caveat)
npm run build          # production build
npm run start          # http://localhost:3210  (studio at /, widget at /widget?…)
npm test               # unit + parser (incl. live github.com) + header integration (auto-starts/stops next start)
OFFLINE=1 npm test     # skip live-network assertions
npm run screenshots    # against a running server; writes screenshots/
```

## Caveats
- **Disk:** Next.js 16 by itself is about 305 MB (its compiled code plus the SWC native binary), so this app can't stay under the requested 300 MB on any Next 16 setup. Locally I removed the optional `sharp` image binaries (`node_modules/@img`, 19 MB; we use `images.unoptimized`). With them gone, `node_modules` is about 360 MB and `.next` is a few MB more.
- The 24h activity sparkline comes from the latest fetched PRs and releases (the first page of each listing), so it's labeled "sampled". The counts (merged 24h, opened 24h, totals) are exact values from GitHub's search totals.
- `ivall/xcl` redirects to `xcl-dev/xcl` on github.com, and the tracker follows the redirect.
- The parsers depend on GitHub's current HTML structure. The live tests in `tests/parse.test.ts` catch it if that markup changes.
