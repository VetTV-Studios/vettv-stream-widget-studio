# VetTV 24/7 Stream Widget Studio

Build clean **1920×1080 browser-source widgets** for OBS Studio and Upstream.so in seconds. Pick a template, pick a theme, tweak the inputs with a live 16:9 preview, then copy one URL into your Browser Source.

**Live:** https://vettv-stream-widget-studio.vercel.app

![Studio UI](screenshots/studio-ui.png)

## Templates
- **GitHub Repo Tracker**: stars, open/merged PRs, merged and opened in the last 24h, a sampled activity sparkline, latest release, and a live feed (up to 6 repos, no token needed).
- **Release Countdown**: D:HH:MM:SS to a Central-time target, tagline, and a milestone checklist with progress.
- **Live News / Status Ticker**: rotating headlines, status cards, a breaking crawl, and optional live RSS/Atom.
- **Windows Build Tracker**: live Windows 11/10 and Insider builds (Future Platforms, Experimental, Beta, Release Preview, Retail) with build number, channel, x64/ARM64, release date, and a latest-drop highlight. Data comes from the public [UUP dump](https://uupdump.net) JSON API (`/api/windows-builds`, cached 5 min). It shows **metadata only**: no Microsoft files are hosted, proxied, or linked for download. VetTV Studios is not affiliated with Microsoft.

## Themes
**Vice City Synthwave**, **Retro CRT**, and **Clean Dark**.

| | |
|---|---|
| ![GitHub tracker, Synthwave](screenshots/widget-github-synthwave-1080p.png) | ![Countdown, Retro CRT](screenshots/widget-countdown-crt-1080p.png) |
| ![Ticker, Clean Dark](screenshots/widget-ticker-clean-1080p.png) | ![Windows Build Tracker, Synthwave](screenshots/widget-windows-synthwave-1080p.png) |

## Use it in OBS / Upstream
1. Open the studio, configure your widget, and click **Copy 1080p Browser-Source URL**.
2. OBS: *Sources → + → Browser*, paste the URL, set width **1920** and height **1080**.
3. Upstream.so: add a **Browser** layer in Stream Designer and paste the URL.

Every route sends `Content-Security-Policy: frame-ancestors *` and never sends `X-Frame-Options`, so it embeds anywhere. No cookies, popups, or scrollbars.

Examples: `/widget?t=github&th=synthwave`, `/widget?t=windows&th=crt&wa=arm64`

## Develop
Requires Node.js 22+ (Node 24 recommended for the native TS test runner).

```sh
npm install
npm run dev          # http://localhost:3210
npm run build && npm run start
npm test             # unit + parser + header integration tests
OFFLINE=1 npm test   # skip live-network assertions
```

See [`PLAN.md`](PLAN.md) for the architecture, URL scheme, and rate-limit design.

## Stack
Next.js 16 (App Router) · React 19 · TypeScript · hand-written CSS and original SVG art. Deployed on Vercel.

---
Made by [VetTV Studios](https://vettvstudios.com). Not affiliated with OBS Project, Upstream, or GitHub.

## License
MIT. See [LICENSE](LICENSE).
