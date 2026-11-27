// Rate-limit-safe GitHub tracker: reads github.com public HTML PR listings (embedded JSON) + releases.atom.
// No REST API, no token. Layered caching: per-endpoint tiered in-memory TTLs, last-good fallback,
// 403/429 cooldown, in-flight de-duplication, plus CDN s-maxage=60 set by the route handler.

export interface PR {
  number: number; title: string; author: string | null; state: 'OPEN' | 'MERGED' | 'CLOSED'; draft: boolean;
  createdAt: string | null; mergedAt: string | null; updatedAt: string | null; comments: number; url: string;
}
export interface Release { title: string; updatedAt: string | null; url: string; author: string }
export interface PullsPage { openCount: number; closedCount: number; totalCount: number; results: PR[] }
export interface RepoStats {
  slug: string; owner: string; repo: string; url: string; color: string; description: string;
  stars: number | null; openPRs: number | null; totalPRs: number | null; mergedPRs: number | null;
  merged24h: number | null; opened24h: number | null; activity24h: number[]; latest: FeedEvent | null; errors: string[];
}
export interface FeedEvent {
  type: 'MERGED' | 'OPENED' | 'CLOSED' | 'RELEASE'; at: string | null; repo: string; number?: number;
  title: string; author: string | null; url: string;
}
export interface TrackerSnapshot {
  generatedAt: string; since24h: string; source: string; repos: RepoStats[]; feed: FeedEvent[];
  totals: { stars: number; openPRs: number; merged24h: number; opened24h: number }; cooldown: boolean; stale?: boolean;
}

export const PALETTE = ['#ff4fd8', '#22e6ff', '#ffd23f', '#3dffc5', '#ff7a45', '#b45cff'];

// ---------- pure parsers (unit-tested against live + fixture HTML) ----------
export function decodeEntities(s: string): string {
  return s.replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function slimPR(p: any): PR {
  const titleHtml = p.titleHtml && p.titleHtml.value ? decodeEntities(String(p.titleHtml.value).replace(/<[^>]+>/g, '')) : null;
  const st = String(p.state || '');
  return {
    number: Number(p.number), title: titleHtml || String(p.title || ''), author: (p.author && p.author.displayLogin) || null,
    state: st.endsWith('MERGED') ? 'MERGED' : st.endsWith('OPEN') ? 'OPEN' : 'CLOSED', draft: /DRAFT/.test(String(p.displayState || '')),
    createdAt: p.createdAt || null, mergedAt: p.mergedAt || null, updatedAt: p.updatedAt || null, comments: Number(p.commentCount || 0),
    url: String(p.permalink || ''),
  };
}

/** Parse the React embedded JSON GitHub ships in /pulls HTML. */
export function parsePullsHtml(html: string): PullsPage {
  const m = html.match(/<script type="application\/json" data-target="react-app\.embeddedData">([\s\S]*?)<\/script>/);
  if (!m) throw new Error('no embedded data');
  const r = JSON.parse(m[1])?.payload?.repoPullsDashboardContentRoute;
  if (!r || typeof r.openCount !== 'number') throw new Error('unexpected pulls payload');
  return { openCount: r.openCount, closedCount: Number(r.closedCount || 0), totalCount: typeof r.totalCount === 'number' ? r.totalCount : 0,
    results: (r.results || []).map(slimPR) };
}

export function parseRepoPage(html: string): { stars: number; description: string } {
  const s = html.match(/"stargazerCount":(\d+)/) || html.match(/id="repo-stars-counter-star"[^>]*title="([\d,]+)"/);
  if (!s) throw new Error('no stars');
  const d = html.match(/<meta name="description" content="([^"]*)"/);
  return { stars: Number(s[1].replace(/,/g, '')), description: d ? decodeEntities(d[1]) : '' };
}

export function parseReleasesAtom(xml: string, fallbackUrl = ''): Release[] {
  return [...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)].slice(0, 5).map(([, e]) => ({
    title: decodeEntities((e.match(/<title[^>]*>([\s\S]*?)<\/title>/) || [, ''])[1] as string).trim(),
    updatedAt: (e.match(/<updated>([^<]+)<\/updated>/) || [, null])[1] as string | null,
    url: (e.match(/<link[^>]*href="([^"]+)"/) || [, fallbackUrl])[1] as string,
    author: (e.match(/<name>([^<]+)<\/name>/) || [, ''])[1] as string,
  }));
}

// ---------- fetch + cache ----------
const UA = 'Mozilla/5.0 (compatible; VetTV-StreamWidgetStudio/1.0; +https://vettv.tv) AppleWebKit/537.36 Chrome/131 Safari/537.36';
const TTL = { fast: 60e3, mid: 180e3, slow: 600e3 };
interface Mem { entries: Record<string, { v: unknown; at: number }>; cooldownUntil: number; snaps: Record<string, { s: TrackerSnapshot; at: number }>; inflight: Record<string, Promise<TrackerSnapshot>> }
const g = globalThis as unknown as { __vettvSWS?: Mem };
const mem: Mem = g.__vettvSWS || (g.__vettvSWS = { entries: {}, cooldownUntil: 0, snaps: {}, inflight: {} });

async function get(url: string, accept = 'text/html'): Promise<string> {
  if (Date.now() < mem.cooldownUntil) throw new Error('cooldown');
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 9000);
  try {
    const r = await fetch(url, { headers: { 'User-Agent': UA, Accept: accept }, redirect: 'follow', signal: ctl.signal, cache: 'no-store' });
    if (r.status === 429 || r.status === 403) { mem.cooldownUntil = Date.now() + 5 * 60e3; throw new Error('HTTP ' + r.status); }
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return await r.text();
  } finally { clearTimeout(t); }
}

async function cached<T>(key: string, ttl: number, fn: () => Promise<T>): Promise<T> {
  const e = mem.entries[key];
  if (e && Date.now() - e.at < ttl) return e.v as T;
  try { const v = await fn(); mem.entries[key] = { v, at: Date.now() }; return v; }
  catch (err) { if (e) return e.v as T; throw err; }
}

const pullsUrl = (base: string, q: string) => `${base}/pulls?q=${encodeURIComponent(q)}`;

async function repoStats(slug: string, color: string, since: string): Promise<{ stats: RepoStats; events: FeedEvent[] }> {
  const [owner, repo] = slug.split('/');
  const base = `https://github.com/${owner}/${repo}`;
  const errors: string[] = [];
  const job = async <T>(k: string, ttl: number, fn: () => Promise<T>): Promise<T | null> => {
    try { return await cached(slug.toLowerCase() + ':' + k, ttl, fn); } catch (e) { errors.push(`${k}: ${(e as Error).message}`); return null; }
  };
  const [m24, open, merged, page, rel, c24] = await Promise.all([
    job('m24', TTL.fast, async () => parsePullsHtml(await get(pullsUrl(base, `is:pr merged:>=${since}`)))),
    job('open', TTL.mid, async () => parsePullsHtml(await get(pullsUrl(base, 'is:pr is:open')))),
    job('merged', TTL.slow, async () => parsePullsHtml(await get(pullsUrl(base, 'is:pr is:merged')))),
    job('page', TTL.slow, async () => parseRepoPage(await get(base))),
    job('rel', TTL.slow, async () => parseReleasesAtom(await get(base + '/releases.atom', 'application/atom+xml'), base + '/releases')),
    job('c24', TTL.mid, async () => parsePullsHtml(await get(pullsUrl(base, `is:pr created:>=${since}`)))),
  ]);
  const seen = new Set<number>(); const events: FeedEvent[] = [];
  for (const p of [...(m24?.results || []), ...(merged?.results.slice(0, 10) || []), ...(open?.results || []), ...(c24?.results || [])]) {
    if (seen.has(p.number)) continue; seen.add(p.number);
    events.push({ type: p.state === 'MERGED' ? 'MERGED' : p.state === 'OPEN' ? 'OPENED' : 'CLOSED', at: p.mergedAt || p.createdAt, repo: slug,
      number: p.number, title: p.title, author: p.author, url: p.url });
  }
  for (const r of rel || []) events.push({ type: 'RELEASE', at: r.updatedAt, repo: slug, title: r.title, author: r.author, url: r.url });
  events.sort((a, b) => (b.at || '').localeCompare(a.at || ''));
  const cutoff = Date.now() - 864e5; const buckets = new Array(24).fill(0);
  for (const e of events) if (e.at) { const t = Date.parse(e.at); if (t >= cutoff) buckets[Math.min(23, Math.floor((t - cutoff) / 36e5))]++; }
  return {
    events,
    stats: {
      slug, owner, repo, url: base, color, description: page?.description || '', stars: page ? page.stars : null,
      openPRs: open ? open.openCount : null, totalPRs: open ? open.openCount + open.closedCount : null, mergedPRs: merged ? merged.totalCount : null,
      merged24h: m24 ? m24.totalCount : null, opened24h: c24 ? c24.totalCount : null, activity24h: buckets, latest: events[0] || null, errors,
    },
  };
}

async function build(repos: string[]): Promise<TrackerSnapshot> {
  const since = new Date(Date.now() - 864e5).toISOString().slice(0, 16) + ':00Z';
  const stats: RepoStats[] = []; let feed: FeedEvent[] = [];
  for (let i = 0; i < repos.length; i++) { // sequential = gentle on github.com
    const { stats: s, events } = await repoStats(repos[i], PALETTE[i % PALETTE.length], since);
    stats.push(s); feed = feed.concat(events);
  }
  feed.sort((a, b) => (b.at || '').localeCompare(a.at || ''));
  const sum = (k: 'stars' | 'openPRs' | 'merged24h' | 'opened24h') => stats.reduce((a, r) => a + (r[k] || 0), 0);
  return {
    generatedAt: new Date().toISOString(), since24h: since, source: 'github.com public HTML PR listings + releases.atom (no API token)',
    repos: stats, feed: feed.slice(0, 40), totals: { stars: sum('stars'), openPRs: sum('openPRs'), merged24h: sum('merged24h'), opened24h: sum('opened24h') },
    cooldown: Date.now() < mem.cooldownUntil,
  };
}

/** Snapshot for a repo set, cached ~55s in memory with in-flight de-dup and last-good fallback. */
export async function getTrackerSnapshot(repos: string[]): Promise<TrackerSnapshot> {
  const key = repos.map((r) => r.toLowerCase()).join(',');
  const snap = mem.snaps[key];
  if (snap && Date.now() - snap.at < 55e3) return snap.s;
  if (!mem.inflight[key]) mem.inflight[key] = build(repos).finally(() => { delete mem.inflight[key]; });
  try {
    const s = await mem.inflight[key];
    const ok = s.repos.some((r) => r.stars != null || r.openPRs != null);
    if (ok || !snap) { mem.snaps[key] = { s, at: Date.now() }; return s; }
    return { ...snap.s, stale: true };
  } catch (e) {
    if (snap) return { ...snap.s, stale: true };
    throw e;
  }
}
