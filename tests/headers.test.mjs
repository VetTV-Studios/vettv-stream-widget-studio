// Integration: boots the production build (`next start`) on a free port, checks embed headers + live API, then stops it.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import net from 'node:net';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const OFFLINE = process.env.OFFLINE === '1';
let base = process.env.BASE || '';
let child = null;

const freePort = () => new Promise((res) => { const s = net.createServer(); s.listen(0, () => { const p = s.address().port; s.close(() => res(p)); }); });

before(async () => {
  if (base) return;
  assert.ok(existsSync(path.join(ROOT, '.next', 'BUILD_ID')), 'run `npm run build` first');
  const port = await freePort();
  child = spawn(process.execPath, [path.join(ROOT, 'node_modules/next/dist/bin/next'), 'start', '-p', String(port)], { cwd: ROOT, env: { ...process.env, NEXT_TELEMETRY_DISABLED: '1' }, stdio: 'ignore' });
  base = `http://127.0.0.1:${port}`;
  for (let i = 0; i < 60; i++) { try { await fetch(base + '/'); return; } catch { await new Promise((r) => setTimeout(r, 250)); } }
  throw new Error('server did not start');
});
after(async () => {
  if (!child) return;
  child.kill('SIGTERM');
  await new Promise((r) => { child.once('exit', r); setTimeout(r, 4000); });
});

const ROUTES = ['/', '/widget?t=github&th=synthwave', '/widget?t=countdown&th=crt', '/widget?t=ticker&th=clean', '/widget?t=windows&th=synthwave', '/api/github-tracker', '/api/feed?url=http://127.0.0.1/', '/api/windows-builds'];

for (const r of ROUTES) {
  test(`embed headers on ${r}`, async () => {
    const res = await fetch(base + r, { method: 'GET' });
    assert.equal(res.headers.get('content-security-policy'), 'frame-ancestors *');
    assert.equal(res.headers.get('x-frame-options'), null, 'must not send X-Frame-Options');
    assert.equal(res.headers.get('set-cookie'), null, 'no cookies');
    await res.arrayBuffer();
  });
}

test('pages return 200 and widget HTML locks to 1920x1080 with no scrollbars', async () => {
  for (const r of ROUTES.slice(0, 5)) assert.equal((await fetch(base + r)).status, 200, r);
  const html = await (await fetch(base + '/widget?t=countdown&th=crt')).text();
  assert.match(html, /overflow:hidden/); assert.match(html, /data-widget-stage/);
});

test('feed proxy rejects private/loopback targets (SSRF guard)', async () => {
  const res = await fetch(base + '/api/feed?url=http://169.254.169.254/latest');
  assert.equal(res.status, 400);
});

test('LIVE: /api/github-tracker returns cached, parsed live GitHub data', { skip: OFFLINE }, async () => {
  const res = await fetch(base + '/api/github-tracker');
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('cache-control'), 'public, s-maxage=60, stale-while-revalidate=60');
  assert.equal(res.headers.get('access-control-allow-origin'), '*');
  const j = await res.json();
  assert.deepEqual(j.repos.map((x) => x.slug), ['ivall/xcl', 'Marvisak/VIctory', 'fxceless/victory-fork']);
  for (const x of j.repos) {
    assert.ok(Number.isInteger(x.stars) && x.stars > 0, `${x.slug} stars`);
    assert.ok(Number.isInteger(x.openPRs), `${x.slug} openPRs`);
    assert.ok(Number.isInteger(x.mergedPRs), `${x.slug} mergedPRs`);
    assert.equal(x.activity24h.length, 24);
  }
  assert.ok(j.feed.length > 0 && j.feed[0].title, 'feed has events');
  const t0 = Date.now(); const again = await (await fetch(base + '/api/github-tracker')).json();
  assert.ok(Date.now() - t0 < 1000, 'second call served from in-memory cache');
  assert.equal(again.generatedAt, j.generatedAt, 'same snapshot (cached)');
});

test('/api/github-tracker validates repo input', async () => {
  const res = await fetch(base + '/api/github-tracker?repo=../../etc/passwd');
  assert.equal(res.status, 400);
});

test('LIVE: /api/windows-builds returns cached, metadata-only Windows build JSON', { skip: OFFLINE }, async () => {
  const res = await fetch(base + '/api/windows-builds');
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('cache-control'), 'public, s-maxage=300, stale-while-revalidate=600');
  assert.equal(res.headers.get('access-control-allow-origin'), '*');
  const j = await res.json();
  assert.ok(j.total > 0 && j.latest && /^\d{5}\.\d+$/.test(j.latest.build));
  assert.ok(j.latest.url.startsWith('https://uupdump.net/'), 'links point to uupdump.net, never Microsoft file URLs');
  assert.equal(JSON.stringify(j).includes('.esd'), false);
  assert.equal(JSON.stringify(j).includes('.cab'), false);
});
