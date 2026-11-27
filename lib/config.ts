// Widget configuration model + URL encoding/decoding.
// Pure TS (erasable syntax only) so Node's built-in test runner can import it directly.

export type TemplateId = 'github' | 'countdown' | 'ticker' | 'windows';
export type WinArch = 'all' | 'amd64' | 'arm64';
export type ThemeId = 'synthwave' | 'crt' | 'clean';
export type CardState = 'ok' | 'warn' | 'down' | 'info';

export interface Milestone { label: string; done: boolean }
export interface StatusCard { label: string; value: string; state: CardState }

export interface WidgetConfig {
  template: TemplateId;
  theme: ThemeId;
  title: string;
  subtitle: string;
  badge: string;
  refresh: number; // seconds, data poll interval
  disclaimer: string;
  // github
  repos: string[];
  // countdown
  target: string; // CT wall time "YYYY-MM-DDTHH:mm"
  tagline: string;
  milestones: Milestone[];
  // ticker
  headlines: string[];
  cards: StatusCard[];
  items: string[];
  feed: string; // optional RSS/Atom URL
  // windows
  winArch: WinArch; // architecture filter for the Windows Build Tracker
}

export const TEMPLATES: { id: TemplateId; name: string; blurb: string }[] = [
  { id: 'github', name: 'GitHub Repo Tracker', blurb: 'Live stars, open/merged PRs, 24h activity, latest drop + feed' },
  { id: 'countdown', name: 'Release Countdown', blurb: 'Ticking D:HH:MM:SS to a CT target with milestone checklist' },
  { id: 'ticker', name: 'Live News / Status Ticker', blurb: 'Headline deck, status cards, breaking crawl, optional RSS' },
  { id: 'windows', name: 'Windows Build Tracker', blurb: 'Live Windows 11/10 + Insider flights via UUP dump metadata' },
];

export const THEMES: { id: ThemeId; name: string; blurb: string }[] = [
  { id: 'synthwave', name: 'Vice City Synthwave', blurb: 'Sunset disc, palms, neon grid' },
  { id: 'crt', name: 'Retro CRT', blurb: 'Phosphor glow, scanlines, bevel frame' },
  { id: 'clean', name: 'Clean Dark', blurb: 'Obsidian slate, crimson accents' },
];

export const DEFAULT_REPOS = ['ivall/xcl', 'Marvisak/VIctory', 'fxceless/victory-fork'];
export const DEFAULT_DISCLAIMER = 'VetTV Studios · Independent open-source projects · No ties to any game publisher · No game files hosted or distributed';
export const WIN_DISCLAIMER = 'Build metadata via UUP dump public API · VetTV Studios is not affiliated with Microsoft · No Microsoft files hosted';
export const MAX_REPOS = 6;
export const MIN_REFRESH = 15;
export const MAX_REFRESH = 600;

const TEMPLATE_DEFAULTS: Record<TemplateId, Pick<WidgetConfig, 'title' | 'subtitle'>> = {
  github: { title: 'GTA VI · PC PORT RACE', subtitle: 'Live open-source progress across every contender' },
  countdown: { title: 'VETTV RETRO OS · LAUNCH', subtitle: 'Counting down to the next big drop' },
  ticker: { title: 'VETTV NEWS DESK', subtitle: 'Live status and headlines, 24/7' },
  windows: { title: 'WINDOWS BUILD TRACKER', subtitle: 'Live Windows 11 / 10 + Insider flights · every channel' },
};

export function defaultConfig(template: TemplateId = 'github'): WidgetConfig {
  return {
    template,
    theme: template === 'countdown' ? 'crt' : template === 'ticker' ? 'clean' : 'synthwave',
    ...TEMPLATE_DEFAULTS[template],
    badge: 'VetTV',
    refresh: template === 'windows' ? 120 : 60,
    disclaimer: template === 'windows' ? WIN_DISCLAIMER : DEFAULT_DISCLAIMER,
    repos: [...DEFAULT_REPOS],
    target: '2027-01-01T00:00',
    tagline: 'Stay tuned. Stay retro.',
    milestones: [
      { label: 'Kernel + Cinnamon base image', done: true },
      { label: 'DOSBox-X 16-bit layer', done: true },
      { label: 'Handheld build QA pass', done: false },
      { label: 'Public beta ISO', done: false },
    ],
    headlines: [
      'VetTV Retro OS nightly image passes boot gate',
      'Stream Widget Studio v1 lands for OBS + Upstream',
      'Community retro night every Friday on VetTV',
    ],
    cards: [
      { label: 'Stream', value: 'ONLINE', state: 'ok' },
      { label: 'Build farm', value: 'GREEN', state: 'ok' },
      { label: 'Chat', value: 'SLOW MODE', state: 'warn' },
      { label: 'Next show', value: '8 PM CT', state: 'info' },
    ],
    items: [
      'Welcome to the VetTV 24/7 stream',
      'Drop a follow and turn on notifications',
      'All projects shown are independent and open source',
    ],
    feed: '',
    winArch: 'all',
  };
}

// ---------- validation helpers ----------
const REPO_RE = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})\/[A-Za-z0-9._-]{1,100}$/;
export function isValidRepo(s: string): boolean { return REPO_RE.test(s) && !s.endsWith('/.') && !s.includes('/..'); }
export function normalizeRepos(list: string[]): string[] {
  const out: string[] = []; const seen = new Set<string>();
  for (const raw of list) {
    const s = raw.trim().replace(/^https?:\/\/github\.com\//i, '').replace(/\.git$/, '').replace(/\/+$/, '');
    if (!isValidRepo(s) || seen.has(s.toLowerCase())) continue;
    seen.add(s.toLowerCase()); out.push(s);
    if (out.length >= MAX_REPOS) break;
  }
  return out;
}
const clampStr = (s: string, n: number) => s.slice(0, n);
export function clampRefresh(n: number): number {
  if (!Number.isFinite(n)) return 60;
  return Math.min(MAX_REFRESH, Math.max(MIN_REFRESH, Math.round(n)));
}
export function isValidTarget(s: string): boolean { return /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(s) && !Number.isNaN(Date.parse(s + ':00Z')); }
export function isSafeFeedUrl(s: string): boolean {
  try {
    const u = new URL(s);
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return false;
    const h = u.hostname.toLowerCase();
    if (h === 'localhost' || h.endsWith('.local') || h.endsWith('.internal') || h === '0.0.0.0' || h.startsWith('[')) return false;
    if (/^(127|10|0)\./.test(h) || /^192\.168\./.test(h) || /^169\.254\./.test(h) || /^172\.(1[6-9]|2\d|3[01])\./.test(h)) return false;
    return true;
  } catch { return false; }
}

// ---------- URL encoding ----------
// Readable, compact query string. Only values that differ from the template defaults are written,
// so a default widget URL is just /widget?t=github&th=synthwave.
const CARD_STATES: CardState[] = ['ok', 'warn', 'down', 'info'];

function listEq<T>(a: T[], b: T[], eq: (x: T, y: T) => boolean = (x, y) => x === y) {
  return a.length === b.length && a.every((x, i) => eq(x, b[i]));
}

export function encodeConfig(c: WidgetConfig): string {
  const d = defaultConfig(c.template);
  const p = new URLSearchParams();
  p.set('t', c.template);
  p.set('th', c.theme);
  if (c.title !== d.title) p.set('title', c.title);
  if (c.subtitle !== d.subtitle) p.set('sub', c.subtitle);
  if (c.badge !== d.badge) p.set('badge', c.badge);
  if (c.refresh !== d.refresh) p.set('r', String(c.refresh));
  if (c.disclaimer !== d.disclaimer) p.set('disc', c.disclaimer);
  if (c.template === 'github') {
    if (!listEq(c.repos, d.repos)) for (const r of c.repos) p.append('repo', r);
  } else if (c.template === 'countdown') {
    if (c.target !== d.target) p.set('to', c.target);
    if (c.tagline !== d.tagline) p.set('tag', c.tagline);
    if (!listEq(c.milestones, d.milestones, (x, y) => x.label === y.label && x.done === y.done)) {
      if (c.milestones.length === 0) p.set('ms', '');
      for (const m of c.milestones) p.append('ms', (m.done ? '+' : '-') + m.label);
    }
  } else if (c.template === 'windows') {
    if (c.winArch !== d.winArch) p.set('wa', c.winArch);
  } else {
    if (!listEq(c.headlines, d.headlines)) { if (!c.headlines.length) p.set('hl', ''); for (const h of c.headlines) p.append('hl', h); }
    if (!listEq(c.cards, d.cards, (x, y) => x.label === y.label && x.value === y.value && x.state === y.state)) {
      if (!c.cards.length) p.set('card', '');
      for (const k of c.cards) p.append('card', `${k.label}~${k.value}~${k.state}`);
    }
    if (!listEq(c.items, d.items)) { if (!c.items.length) p.set('item', ''); for (const i of c.items) p.append('item', i); }
    if (c.feed) p.set('feed', c.feed);
  }
  return p.toString();
}

export function widgetPath(c: WidgetConfig): string { return '/widget?' + encodeConfig(c); }

type ParamSource = URLSearchParams | Record<string, string | string[] | undefined>;
function toParams(src: ParamSource | string): URLSearchParams {
  if (typeof src === 'string') return new URLSearchParams(src.startsWith('?') ? src.slice(1) : src);
  if (src instanceof URLSearchParams) return src;
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(src)) {
    if (v === undefined) continue;
    for (const x of Array.isArray(v) ? v : [v]) p.append(k, x);
  }
  return p;
}
const nonEmpty = (xs: string[]) => xs.filter((x) => x.trim() !== '');

export function decodeConfig(src: ParamSource | string): WidgetConfig {
  const p = toParams(src);
  const t = p.get('t');
  const template: TemplateId = t === 'countdown' || t === 'ticker' || t === 'windows' ? t : 'github';
  const c = defaultConfig(template);
  const th = p.get('th');
  if (th === 'synthwave' || th === 'crt' || th === 'clean') c.theme = th;
  if (p.has('title')) c.title = clampStr(p.get('title') || '', 80);
  if (p.has('sub')) c.subtitle = clampStr(p.get('sub') || '', 140);
  if (p.has('badge')) c.badge = clampStr(p.get('badge') || '', 16);
  if (p.has('r')) c.refresh = clampRefresh(Number(p.get('r')));
  if (p.has('disc')) c.disclaimer = clampStr(p.get('disc') || '', 200);
  if (p.has('repo')) { const r = normalizeRepos(p.getAll('repo')); if (r.length) c.repos = r; }
  if (p.has('to') && isValidTarget(p.get('to') || '')) c.target = p.get('to') as string;
  if (p.has('tag')) c.tagline = clampStr(p.get('tag') || '', 120);
  if (p.has('ms')) c.milestones = nonEmpty(p.getAll('ms')).slice(0, 8).map((s) => {
    const done = s.startsWith('+'); const label = /^[+-]/.test(s) ? s.slice(1) : s;
    return { label: clampStr(label, 80), done };
  });
  if (p.has('hl')) c.headlines = nonEmpty(p.getAll('hl')).slice(0, 10).map((s) => clampStr(s, 140));
  if (p.has('card')) c.cards = nonEmpty(p.getAll('card')).slice(0, 6).map((s) => {
    const [label = '', value = '', state = 'info'] = s.split('~');
    return { label: clampStr(label, 32), value: clampStr(value, 32), state: (CARD_STATES as string[]).includes(state) ? (state as CardState) : 'info' };
  });
  if (p.has('item')) c.items = nonEmpty(p.getAll('item')).slice(0, 20).map((s) => clampStr(s, 200));
  if (p.has('wa')) { const a = p.get('wa'); if (a === 'amd64' || a === 'arm64' || a === 'all') c.winArch = a; }
  if (p.has('feed')) { const f = p.get('feed') || ''; c.feed = isSafeFeedUrl(f) ? f : ''; }
  return c;
}

// ---------- America/Chicago time helpers ----------
export const CT_ZONE = 'America/Chicago';

/** Offset (ms) of America/Chicago from UTC at a given instant, e.g. -6h in winter, -5h in summer. */
export function ctOffsetMs(utcMs: number): number {
  const f = new Intl.DateTimeFormat('en-US', { timeZone: CT_ZONE, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' });
  const parts: Record<string, number> = {};
  for (const x of f.formatToParts(new Date(utcMs))) if (x.type !== 'literal') parts[x.type] = Number(x.value);
  const asUtc = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour % 24, parts.minute, parts.second);
  return asUtc - Math.floor(utcMs / 1000) * 1000;
}

/** Convert a CT wall-clock "YYYY-MM-DDTHH:mm" to a UTC epoch ms (DST-aware). */
export function ctWallToUtc(wall: string): number {
  const m = wall.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/);
  if (!m) return NaN;
  const naive = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]);
  let utc = naive - ctOffsetMs(naive);
  utc = naive - ctOffsetMs(utc); // second pass settles DST edges
  return utc;
}

export function formatCountdown(ms: number): { d: string; h: string; m: string; s: string; done: boolean } {
  const done = ms <= 0; const t = Math.max(0, Math.floor(ms / 1000));
  const d = Math.floor(t / 86400), h = Math.floor((t % 86400) / 3600), mi = Math.floor((t % 3600) / 60), s = t % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return { d: String(d), h: pad(h), m: pad(mi), s: pad(s), done };
}
