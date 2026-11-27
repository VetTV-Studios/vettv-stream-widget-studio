import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  decodeConfig, defaultConfig, encodeConfig, widgetPath, normalizeRepos, clampRefresh, isSafeFeedUrl, ctWallToUtc, formatCountdown,
  type WidgetConfig,
} from '../lib/config.ts';

test('default configs encode to a minimal clean URL', () => {
  assert.equal(widgetPath(defaultConfig('github')), '/widget?t=github&th=synthwave');
  assert.equal(widgetPath(defaultConfig('countdown')), '/widget?t=countdown&th=crt');
  assert.equal(widgetPath(defaultConfig('ticker')), '/widget?t=ticker&th=clean');
});

test('github config round-trips with custom repos, text and special characters', () => {
  const c: WidgetConfig = { ...defaultConfig('github'), theme: 'clean', title: 'Race & Chase #1 — “PC” ✓', subtitle: 'a=b?c/d', badge: 'Vet TV', refresh: 90,
    disclaimer: 'No game files. 100% open-source!', repos: ['vercel/next.js', 'facebook/react'] };
  const qs = encodeConfig(c);
  assert.match(qs, /repo=vercel%2Fnext\.js&repo=facebook%2Freact/);
  assert.deepEqual(decodeConfig(qs), c);
  assert.deepEqual(decodeConfig('?' + qs), c, 'leading ? accepted');
  assert.deepEqual(decodeConfig(new URLSearchParams(qs)), c, 'URLSearchParams accepted');
});

test('countdown config round-trips milestones with done flags', () => {
  const c: WidgetConfig = { ...defaultConfig('countdown'), target: '2027-03-14T19:30', tagline: 'Soon™',
    milestones: [{ label: 'Alpha + beta', done: true }, { label: '-dash first', done: false }, { label: '+plus first', done: true }] };
  assert.deepEqual(decodeConfig(encodeConfig(c)), c);
});

test('ticker config round-trips headlines, cards, items and feed', () => {
  const c: WidgetConfig = { ...defaultConfig('ticker'), theme: 'synthwave', headlines: ['One', 'Two, three'],
    cards: [{ label: 'API', value: '99.9%', state: 'ok' }, { label: 'Queue', value: 'Backed up', state: 'down' }],
    items: ['Crawl & roll'], feed: 'https://hnrss.org/frontpage?points=100' };
  assert.deepEqual(decodeConfig(encodeConfig(c)), c);
});

test('empty lists are preserved distinctly from defaults', () => {
  const c: WidgetConfig = { ...defaultConfig('ticker'), headlines: [], items: [], cards: [] };
  const d = decodeConfig(encodeConfig(c));
  assert.deepEqual([d.headlines, d.items, d.cards], [[], [], []]);
});

test('Next.js searchParams record shape (string | string[]) decodes', () => {
  const d = decodeConfig({ t: 'github', th: 'crt', repo: ['ivall/xcl', 'Marvisak/VIctory'], title: 'X' });
  assert.equal(d.theme, 'crt'); assert.deepEqual(d.repos, ['ivall/xcl', 'Marvisak/VIctory']); assert.equal(d.title, 'X');
});

test('hostile / invalid input is sanitized', () => {
  const d = decodeConfig('t=evil&th=nope&r=1&repo=../../etc&repo=a/b/c&repo=https://github.com/ivall/xcl.git&to=garbage&feed=http://127.0.0.1/x&title=' + 'A'.repeat(500));
  assert.equal(d.template, 'github'); assert.equal(d.theme, 'synthwave'); assert.equal(d.refresh, 15);
  assert.deepEqual(d.repos, ['ivall/xcl']); assert.equal(d.title.length, 80); assert.equal(d.feed, '');
  assert.equal(decodeConfig('t=countdown&to=garbage').target, defaultConfig('countdown').target);
});

test('repo normalization dedupes, strips URLs and caps at 6', () => {
  assert.deepEqual(normalizeRepos(['A/b', 'a/B', ' https://github.com/x/y/ ', 'bad', '-x/y']), ['A/b', 'x/y']);
  assert.equal(normalizeRepos(Array.from({ length: 10 }, (_, i) => `o/r${i}`)).length, 6);
});

test('refresh clamp and feed URL safety', () => {
  assert.equal(clampRefresh(5), 15); assert.equal(clampRefresh(9999), 600); assert.equal(clampRefresh(NaN), 60);
  for (const bad of ['file:///etc/passwd', 'http://localhost:3000', 'http://10.0.0.1/', 'http://192.168.1.1', 'http://169.254.169.254/latest', 'javascript:alert(1)', 'http://[::1]/'])
    assert.equal(isSafeFeedUrl(bad), false, bad);
  assert.equal(isSafeFeedUrl('https://github.com/ivall/xcl/releases.atom'), true);
});

test('CT wall time converts DST-aware to UTC', () => {
  assert.equal(new Date(ctWallToUtc('2026-12-25T00:00')).toISOString(), '2026-12-25T06:00:00.000Z'); // CST -6
  assert.equal(new Date(ctWallToUtc('2026-07-04T20:00')).toISOString(), '2026-07-05T01:00:00.000Z'); // CDT -5
  assert.ok(Number.isNaN(ctWallToUtc('nope')));
});

test('countdown formatting', () => {
  assert.deepEqual(formatCountdown(((2 * 24 + 3) * 3600 + 4 * 60 + 5) * 1000 + 999), { d: '2', h: '03', m: '04', s: '05', done: false });
  assert.equal(formatCountdown(-5).done, true);
});
