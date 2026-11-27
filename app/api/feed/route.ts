import { isSafeFeedUrl } from '@/lib/config.ts';
import { parseFeed } from '@/lib/feed.ts';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const g = globalThis as unknown as { __vettvFeed?: Record<string, { v: unknown; at: number }> };
const mem = g.__vettvFeed || (g.__vettvFeed = {});
const TTL = 120e3;

export async function GET(req: Request) {
  const target = new URL(req.url).searchParams.get('url') || '';
  const headers = { 'Cache-Control': 'public, s-maxage=120, stale-while-revalidate=120', 'Access-Control-Allow-Origin': '*', 'Content-Type': 'application/json; charset=utf-8' };
  if (!isSafeFeedUrl(target)) return new Response(JSON.stringify({ error: 'invalid feed url' }), { status: 400, headers: { ...headers, 'Cache-Control': 'no-store' } });
  const hit = mem[target];
  if (hit && Date.now() - hit.at < TTL) return new Response(JSON.stringify(hit.v), { status: 200, headers });
  try {
    const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 8000);
    const r = await fetch(target, { headers: { 'User-Agent': 'VetTV-StreamWidgetStudio/1.0', Accept: 'application/rss+xml, application/atom+xml, application/xml, text/xml' }, signal: ctl.signal, cache: 'no-store' }).finally(() => clearTimeout(t));
    if (!r.ok) throw new Error('HTTP ' + r.status);
    if (!isSafeFeedUrl(r.url || target)) throw new Error('redirected to blocked host');
    const text = (await r.text()).slice(0, 2_000_000);
    const v = { fetchedAt: new Date().toISOString(), ...parseFeed(text) };
    mem[target] = { v, at: Date.now() };
    return new Response(JSON.stringify(v), { status: 200, headers });
  } catch (e) {
    if (hit) return new Response(JSON.stringify({ ...(hit.v as object), stale: true }), { status: 200, headers });
    return new Response(JSON.stringify({ error: (e as Error).message }), { status: 502, headers: { ...headers, 'Cache-Control': 'no-store' } });
  }
}
