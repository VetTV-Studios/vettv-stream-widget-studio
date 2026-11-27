// Windows Build Tracker: live Windows 11/10 + Insider flight METADATA from UUP dump's public JSON API
// (https://api.uupdump.net/listid.php). Strictly metadata only: build numbers, titles, arch, dates and a
// link to the matching uupdump.net page. No Microsoft files are fetched, hosted, or proxied.
// Pure parsers are erasable TS so Node's built-in test runner can import them directly.

export type WinChannel = 'future' | 'experimental' | 'beta' | 'rp' | 'retail';
export type WinArchFilter = 'all' | 'amd64' | 'arm64';

export const WIN_CHANNELS: { id: WinChannel; name: string; short: string; legacy: string; color: string }[] = [
  { id: 'future', name: 'Experimental (Future Platforms)', short: 'Future Platforms', legacy: 'Experimental · ex-Canary', color: '#ffd23f' },
  { id: 'experimental', name: 'Experimental', short: 'Experimental', legacy: 'ex-Dev channel', color: '#ff4fd8' },
  { id: 'beta', name: 'Beta', short: 'Beta', legacy: 'Beta channel', color: '#22e6ff' },
  { id: 'rp', name: 'Release Preview', short: 'Release Preview', legacy: 'optional preview updates', color: '#3dffc5' },
  { id: 'retail', name: 'Retail', short: 'Retail', legacy: 'generally available', color: '#ff7a45' },
];
export const channelName = (c: WinChannel) => WIN_CHANNELS.find((x) => x.id === c)?.name || c;

export interface UupListEntry { title: string; build: string; arch: string; created: number | null; uuid: string }
export interface WinBuild {
  key: string; // build|channel (dedupe key: one row per build + channel, arch variants merged)
  build: string; major: number; channel: WinChannel; family: 'Windows 11' | 'Windows 10';
  title: string; arch: string[]; created: string | null; uuid: string; url: string;
}
export interface WinSnapshot {
  generatedAt: string; source: string; arch: WinArchFilter; total: number;
  latest: WinBuild | null; channels: Record<WinChannel, WinBuild | null>; recent: WinBuild[];
  counts: { last7d: number; insider7d: number }; stale?: boolean; cooldown?: boolean;
}

export const UUP_API = 'https://api.uupdump.net/listid.php?sortByDate=1';
export const uupPageUrl = (uuid: string) => `https://uupdump.net/selectlang.php?id=${encodeURIComponent(uuid)}`;

// Updates that are not OS builds people track (servicing stacks, .NET, server, cloud PC, OOBE, defender, etc.).
const EXCLUDE = /\.NET|Server|server operating system|Azure|HCI|CPC|Cloud PC|OOBE|Hotpatch|Feature Experience Pack|Servicing Stack|Defender|Malicious|Safe OS|Dynamic Update|Setup Update|Language|Driver/i;
const RETAIL_BASES = [19041, 22000, 22621, 22631, 26100, 26200, 26300, 28000];

/** Classify a UUP dump title into a Windows channel, or null if it isn't a client OS build we track. */
export function classifyBuild(title: string, build: string): { channel: WinChannel; family: 'Windows 11' | 'Windows 10' } | null {
  const fam = /Windows 11\b/i.test(title) ? 'Windows 11' : /Windows 10\b/i.test(title) ? 'Windows 10' : null;
  if (!fam || EXCLUDE.test(title)) return null;
  const major = parseInt(build, 10);
  if (!Number.isFinite(major) || major < 10000) return null;
  if (/Insider Preview/i.test(title)) {
    // Future Platforms (ex-Canary): rs_prerelease / 27xxx / 29xxx+ builds not aligned to a retail release.
    if (/rs_prerelease/i.test(title) || major >= 29000 || (major >= 27000 && major < 28000)) return { channel: 'future', family: fam };
    // Enablement-package flights: base+20 = Beta (26320, 28020, 26120), base+40/+120 = Experimental (26340, 28120).
    const base = [...RETAIL_BASES].reverse().find((b) => b <= major) ?? Math.floor(major / 100) * 100;
    return { channel: major - base === 20 ? 'beta' : 'experimental', family: fam };
  }
  if (fam === 'Windows 10') return { channel: 'retail', family: fam };
  if (/^Preview Update/i.test(title)) return { channel: 'rp', family: fam };
  if (/^(Windows 11, version|Cumulative Update for Windows 11|Update for Windows 11|Security Update for Windows 11)/i.test(title)) return { channel: 'retail', family: fam };
  return null;
}

const ARCHES = new Set(['amd64', 'arm64']);

/** Parse the raw listid.php JSON, keep notable client builds, dedupe by build + channel (merging arch). Newest first. */
export function parseListId(json: unknown, arch: WinArchFilter = 'all', limit = 400): WinBuild[] {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const raw = (json as any)?.response?.builds;
  if (!raw || typeof raw !== 'object') throw new Error('unexpected listid payload');
  const list: UupListEntry[] = (Array.isArray(raw) ? raw : Object.values(raw)) as UupListEntry[];
  const out = new Map<string, WinBuild>();
  for (const e of list) {
    if (!e || typeof e.title !== 'string' || typeof e.build !== 'string') continue;
    const a = String(e.arch || '').toLowerCase();
    if (!ARCHES.has(a) || (arch !== 'all' && a !== arch)) continue;
    const cls = classifyBuild(e.title, e.build);
    if (!cls) continue;
    const key = `${e.build}|${cls.channel}`;
    const created = typeof e.created === 'number' && e.created > 0 ? new Date(e.created * 1000).toISOString() : null;
    const hit = out.get(key);
    if (hit) {
      if (!hit.arch.includes(a)) hit.arch.push(a);
      // keep the newest timestamp; prefer the amd64 entry's uuid/link
      if (created && (!hit.created || created > hit.created)) hit.created = created;
      if (a === 'amd64') { hit.uuid = e.uuid; hit.url = uupPageUrl(e.uuid); }
      continue;
    }
    out.set(key, {
      key, build: e.build, major: parseInt(e.build, 10), channel: cls.channel, family: cls.family,
      title: e.title.replace(/\s+\(\d+\)$/, ''), arch: [a], created, uuid: e.uuid, url: uupPageUrl(e.uuid),
    });
  }
  const builds = [...out.values()];
  for (const b of builds) b.arch.sort();
  builds.sort((x, y) => (y.created || '').localeCompare(x.created || '') || y.build.localeCompare(x.build, 'en', { numeric: true }));
  return builds.slice(0, limit);
}

/** Newest drop per channel (by created date, then build number). Windows 10 is excluded from the Retail slot. */
export function latestPerChannel(builds: WinBuild[]): Record<WinChannel, WinBuild | null> {
  const r = { future: null, experimental: null, beta: null, rp: null, retail: null } as Record<WinChannel, WinBuild | null>;
  for (const b of builds) {
    if (b.channel === 'retail' && b.family !== 'Windows 11') continue;
    const cur = r[b.channel];
    const newer = !cur || (b.created || '') > (cur.created || '') || ((b.created || '') === (cur.created || '') && b.build.localeCompare(cur.build, 'en', { numeric: true }) > 0);
    if (newer) r[b.channel] = b;
  }
  return r;
}

export function buildSnapshot(json: unknown, arch: WinArchFilter, now = Date.now()): WinSnapshot {
  const all = parseListId(json, arch);
  const week = new Date(now - 7 * 86400e3).toISOString();
  const recent = all.slice(0, 12);
  const last7 = all.filter((b) => b.created && b.created >= week);
  return {
    generatedAt: new Date(now).toISOString(), source: 'api.uupdump.net/listid.php (metadata only)', arch, total: all.length,
    latest: all[0] || null, channels: latestPerChannel(all), recent,
    counts: { last7d: last7.length, insider7d: last7.filter((b) => b.channel !== 'retail' && b.channel !== 'rp').length },
  };
}

export function normalizeArch(s: string | null | undefined): WinArchFilter {
  return s === 'amd64' || s === 'arm64' ? s : 'all';
}

// ---------- fetch + cache (polite to api.uupdump.net) ----------
const UA = 'VetTV-StreamWidgetStudio/1.0 (+https://vettv-stream-widget-studio.vercel.app; metadata-only Windows build tracker)';
const TTL = 5 * 60e3; // one upstream fetch per 5 min per server instance
const COOLDOWN = 10 * 60e3; // back off 10 min after an upstream error / 429
interface Mem { raw: { v: unknown; at: number } | null; inflight: Promise<unknown> | null; cooldownUntil: number }
const g = globalThis as unknown as { __vettvWin?: Mem };
const mem: Mem = g.__vettvWin || (g.__vettvWin = { raw: null, inflight: null, cooldownUntil: 0 });

async function fetchRaw(): Promise<unknown> {
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 12000);
  try {
    const r = await fetch(UUP_API, { headers: { 'User-Agent': UA, Accept: 'application/json' }, signal: ctl.signal, cache: 'no-store' });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const j = await r.json();
    parseListId(j, 'all', 1); // validate shape before caching
    return j;
  } finally { clearTimeout(t); }
}

/** Snapshot with 5-min in-memory cache, in-flight de-dup, 10-min error cooldown and last-good fallback. */
export async function getWindowsSnapshot(arch: WinArchFilter = 'all'): Promise<WinSnapshot> {
  const fresh = mem.raw && Date.now() - mem.raw.at < TTL;
  const cooling = Date.now() < mem.cooldownUntil;
  if (!fresh && !cooling) {
    if (!mem.inflight) mem.inflight = fetchRaw().then((v) => { mem.raw = { v, at: Date.now() }; return v; })
      .catch((e) => { mem.cooldownUntil = Date.now() + COOLDOWN; throw e; })
      .finally(() => { mem.inflight = null; });
    try { await mem.inflight; } catch (e) { if (!mem.raw) throw e; }
  }
  if (!mem.raw) throw new Error(cooling ? 'cooldown' : 'no data');
  const snap = buildSnapshot(mem.raw.v, arch);
  if (Date.now() - mem.raw.at >= TTL) snap.stale = true;
  if (Date.now() < mem.cooldownUntil) snap.cooldown = true;
  return snap;
}
