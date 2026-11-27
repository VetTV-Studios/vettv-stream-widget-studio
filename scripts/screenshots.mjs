// Captures verified screenshots against a running server (default http://localhost:3210).
// Usage: npm run start (in another shell) && node scripts/screenshots.mjs [baseUrl]
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
import path from 'node:path';

const BASE = process.argv[2] || process.env.BASE || 'http://localhost:3210';
const OUT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..', 'screenshots');
const CHROME = process.env.CHROME_PATH || '/usr/bin/google-chrome';
mkdirSync(OUT, { recursive: true });

const shots = [
  { file: 'studio-ui.png', url: '/', vp: [1440, 900], studio: true },
  { file: 'widget-github-synthwave-1080p.png', url: '/widget?t=github&th=synthwave', vp: [1920, 1080], github: true },
  { file: 'widget-countdown-crt-1080p.png', url: '/widget?t=countdown&th=crt', vp: [1920, 1080] },
  { file: 'widget-ticker-clean-1080p.png', url: '/widget?t=ticker&th=clean', vp: [1920, 1080] },
  { file: 'widget-windows-synthwave-1080p.png', url: '/widget?t=windows&th=synthwave', vp: [1920, 1080], windows: true },
  { file: 'widget-windows-crt-1080p.png', url: '/widget?t=windows&th=crt', vp: [1920, 1080], windows: true },
  { file: 'widget-windows-clean-1080p.png', url: '/widget?t=windows&th=clean', vp: [1920, 1080], windows: true },
];
const only = process.env.ONLY ? new RegExp(process.env.ONLY) : null;

const browser = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox', '--hide-scrollbars=false'] });
let failed = false;
try {
  for (const s of shots.filter((x) => !only || only.test(x.file))) {
    const page = await browser.newPage({ viewport: { width: s.vp[0], height: s.vp[1] }, deviceScaleFactor: 1 });
    const errs = [];
    page.on('pageerror', (e) => errs.push(e.message));
    page.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
    await page.goto(BASE + s.url, { waitUntil: 'networkidle' });
    if (s.github) {
      await page.waitForFunction(() => [...document.querySelectorAll('.w-repo-stars')].length >= 3 && [...document.querySelectorAll('.w-repo-stars')].every((e) => /\d/.test(e.textContent || '')), null, { timeout: 45000 });
    }
    if (s.windows) {
      await page.waitForFunction(() => /\d{5}\.\d+/.test(document.querySelector('.w-wb-hero-num')?.textContent || ''), null, { timeout: 45000 });
    }
    if (s.studio) {
      const f = page.frameLocator('iframe');
      await f.locator('.w-repo-stars').first().waitFor({ timeout: 45000 });
      await page.waitForTimeout(2500);
    } else {
      await page.waitForFunction(() => !/--:--/.test(document.querySelector('[data-clock]')?.textContent || '--:--'), null, { timeout: 10000 });
      await page.waitForTimeout(1500);
    }
    const m = await page.evaluate(() => {
      const d = document.documentElement;
      const stage = document.querySelector('[data-widget-stage]');
      const out = stage ? [...stage.querySelectorAll('.w-card,.w-header,.w-footer,.w-crawl,.w-pills')].filter((e) => {
        const r = e.getBoundingClientRect(); return r.right > 1920.5 || r.bottom > 1080.5 || r.left < -0.5 || r.top < -0.5;
      }).map((e) => e.className) : [];
      return { scrollW: d.scrollWidth, scrollH: d.scrollHeight, vw: innerWidth, vh: innerHeight, outOfFrame: out,
        clock: document.querySelector('[data-clock]')?.textContent || null, url: document.querySelector('[data-url]')?.textContent || null };
    });
    const noScroll = m.scrollW <= m.vw && m.scrollH <= m.vh;
    const ok = noScroll && m.outOfFrame.length === 0 && errs.length === 0;
    if (!ok) failed = true;
    console.log(JSON.stringify({ file: s.file, ok, noScroll, ...m, errors: errs }));
    await page.screenshot({ path: path.join(OUT, s.file) });
    await page.close();
  }
} finally {
  await browser.close();
}
process.exit(failed ? 1 : 0);
