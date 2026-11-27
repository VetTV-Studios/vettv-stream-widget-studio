import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parsePullsHtml, parseRepoPage, parseReleasesAtom, decodeEntities } from '../lib/github.ts';
import { parseFeed } from '../lib/feed.ts';

const OFFLINE = process.env.OFFLINE === '1';
const UA = 'Mozilla/5.0 (compatible; VetTV-StreamWidgetStudio-tests/1.0)';

const pullsFixture = (payload: object) =>
  `<html><script type="application/json" data-target="react-app.embeddedData">${JSON.stringify({ payload: { repoPullsDashboardContentRoute: payload } })}</script></html>`;

test('parsePullsHtml reads counts + PR list from embedded JSON', () => {
  const html = pullsFixture({ openCount: 12, closedCount: 30, totalCount: 7, results: [
    { number: 42, titleHtml: { value: 'Fix <code>shader</code> &amp; GPU' }, author: { displayLogin: 'dev1' }, state: 'REPO_PULL_REQUEST_STATE_MERGED',
      displayState: 'MERGED', createdAt: '2026-11-26T10:00:00Z', mergedAt: '2026-11-26T12:00:00Z', commentCount: 3, permalink: 'https://github.com/o/r/pull/42' },
    { number: 43, title: 'Draft thing', author: null, state: 'REPO_PULL_REQUEST_STATE_OPEN', displayState: 'DRAFT', createdAt: '2026-11-26T11:00:00Z', permalink: 'u' },
  ] });
  const r = parsePullsHtml(html);
  assert.equal(r.openCount, 12); assert.equal(r.closedCount, 30); assert.equal(r.totalCount, 7);
  assert.equal(r.results[0].title, 'Fix shader & GPU'); assert.equal(r.results[0].state, 'MERGED'); assert.equal(r.results[0].author, 'dev1');
  assert.equal(r.results[1].state, 'OPEN'); assert.equal(r.results[1].draft, true); assert.equal(r.results[1].author, null);
});

test('parsePullsHtml tolerates missing totalCount/results and rejects junk', () => {
  assert.deepEqual(parsePullsHtml(pullsFixture({ openCount: 0, closedCount: 0 })), { openCount: 0, closedCount: 0, totalCount: 0, results: [] });
  assert.throws(() => parsePullsHtml('<html>rate limited</html>'), /no embedded data/);
  assert.throws(() => parsePullsHtml(pullsFixture({ nope: 1 })), /unexpected/);
});

test('parseRepoPage + parseReleasesAtom + entities', () => {
  assert.deepEqual(parseRepoPage('<meta name="description" content="Tom &amp; Jerry"> "stargazerCount":1234,'), { stars: 1234, description: 'Tom & Jerry' });
  const atom = `<feed><entry><updated>2026-11-20T00:00:00Z</updated><link rel="alternate" type="text/html" href="https://github.com/o/r/releases/tag/v1"/><title>v1.0 &lt;beta&gt;</title><author><name>me</name></author></entry></feed>`;
  assert.deepEqual(parseReleasesAtom(atom), [{ title: 'v1.0 <beta>', updatedAt: '2026-11-20T00:00:00Z', url: 'https://github.com/o/r/releases/tag/v1', author: 'me' }]);
  assert.equal(decodeEntities('&#39;a&#x27;&quot;'), `'a'"`);
});

test('parseFeed handles RSS 2.0 (CDATA) and Atom', () => {
  const rss = `<rss><channel><title>News</title><item><title><![CDATA[Big & bold]]></title><link>https://x.y/1</link><pubDate>Thu, 26 Nov 2026 18:00:00 GMT</pubDate></item></channel></rss>`;
  assert.deepEqual(parseFeed(rss), { title: 'News', items: [{ title: 'Big & bold', url: 'https://x.y/1', at: '2026-11-26T18:00:00.000Z' }] });
  const atom = `<feed><title>A</title><entry><title>E1</title><link href="https://a/1"/><updated>2026-11-26T00:00:00Z</updated></entry></feed>`;
  assert.equal(parseFeed(atom).items[0].url, 'https://a/1');
});

// ---- live github.com checks (prove the parsers still match GitHub's real markup) ----
async function fetchText(url: string) {
  const r = await fetch(url, { headers: { 'User-Agent': UA, Accept: url.endsWith('.atom') ? 'application/atom+xml' : 'text/html' } });
  assert.equal(r.status, 200, `${url} -> ${r.status}`);
  return r.text();
}

test('LIVE: github.com PR listing for Marvisak/VIctory parses', { skip: OFFLINE }, async () => {
  const r = parsePullsHtml(await fetchText('https://github.com/Marvisak/VIctory/pulls?q=' + encodeURIComponent('is:pr is:open')));
  assert.ok(r.openCount > 0, 'open PRs'); assert.ok(r.results.length > 0); assert.ok(r.results[0].number > 0 && r.results[0].title.length > 0);
});

test('LIVE: repo page stars + releases.atom for ivall/xcl parse', { skip: OFFLINE }, async () => {
  const page = parseRepoPage(await fetchText('https://github.com/ivall/xcl'));
  assert.ok(page.stars > 0, 'stars > 0');
  const rel = parseReleasesAtom(await fetchText('https://github.com/ivall/xcl/releases.atom'));
  assert.ok(Array.isArray(rel));
});
