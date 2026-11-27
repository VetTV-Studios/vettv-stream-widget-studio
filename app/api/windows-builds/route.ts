import { getWindowsSnapshot, normalizeArch } from '@/lib/windows.ts';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

// Metadata only (build numbers / titles / dates from api.uupdump.net). No Microsoft files are hosted or proxied.
const CACHE = 'public, s-maxage=300, stale-while-revalidate=600';

export async function GET(req: Request) {
  const arch = normalizeArch(new URL(req.url).searchParams.get('arch'));
  const headers = { 'Cache-Control': CACHE, 'Access-Control-Allow-Origin': '*', 'Content-Type': 'application/json; charset=utf-8' };
  try {
    return new Response(JSON.stringify(await getWindowsSnapshot(arch)), { status: 200, headers });
  } catch (e) {
    return new Response(JSON.stringify({ error: (e as Error).message }), { status: 503, headers: { ...headers, 'Cache-Control': 'no-store' } });
  }
}
