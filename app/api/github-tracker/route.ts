import { DEFAULT_REPOS, normalizeRepos } from '@/lib/config.ts';
import { getTrackerSnapshot } from '@/lib/github.ts';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const CACHE = 'public, s-maxage=60, stale-while-revalidate=60';

export async function GET(req: Request) {
  const url = new URL(req.url);
  const asked = url.searchParams.getAll('repo').flatMap((r) => r.split(','));
  const repos = asked.length ? normalizeRepos(asked) : DEFAULT_REPOS;
  const headers = { 'Cache-Control': CACHE, 'Access-Control-Allow-Origin': '*', 'Content-Type': 'application/json; charset=utf-8' };
  if (!repos.length) return new Response(JSON.stringify({ error: 'no valid owner/repo given' }), { status: 400, headers: { ...headers, 'Cache-Control': 'no-store' } });
  try {
    const snap = await getTrackerSnapshot(repos);
    return new Response(JSON.stringify(snap), { status: 200, headers });
  } catch (e) {
    return new Response(JSON.stringify({ error: (e as Error).message }), { status: 503, headers: { ...headers, 'Cache-Control': 'no-store' } });
  }
}
