'use client';
import { useMemo, useRef } from 'react';
import type { WidgetConfig } from '@/lib/config.ts';
import type { FeedEvent, RepoStats, TrackerSnapshot } from '@/lib/github.ts';
import { Header } from '../Chrome.tsx';
import { Sparkline } from '../Sparkline.tsx';
import { ago, fmtClock, fmtShort, useNow, usePoll } from '../hooks.ts';

const fmt = (n: number | null | undefined) => (n == null ? '—' : n.toLocaleString('en-US'));
const short = (slug: string) => slug.split('/')[1] || slug;

function EventTag({ type }: { type: FeedEvent['type'] }) {
  return <span className={`w-tag w-tag-${type.toLowerCase()}`}>{type}</span>;
}

function RepoCard({ r, now, compact }: { r: RepoStats; now: number | null; compact: boolean }) {
  const ok = r.stars != null || r.openPRs != null;
  return (
    <div className="w-card w-repo" style={{ ['--rc' as string]: r.color }}>
      <div className="w-repo-name">{short(r.slug)}</div>
      <div className="w-repo-head">
        <div className="w-repo-slug">{r.slug}</div>
        <div className="w-repo-stars">★ {fmt(r.stars)}</div>
      </div>
      <div className="w-repo-stats">
        <div><b>{fmt(r.openPRs)}</b><span>Open PRs</span></div>
        <div><b>{fmt(r.mergedPRs)}</b><span>Merged</span></div>
        <div><b className="hot">{fmt(r.merged24h)}</b><span>Merged 24h</span></div>
        {!compact ? <div><b>{fmt(r.opened24h)}</b><span>Opened 24h</span></div> : null}
      </div>
      <div className="w-repo-spark">
        <div className="w-label">Activity · 24h <span style={{ opacity: .7 }}>(latest PRs sampled)</span></div>
        <Sparkline data={r.activity24h} color={r.color} w={400} h={compact ? 60 : 160} />
      </div>
      <div className="w-repo-latest">
        {!ok ? <span className="w-muted">Waiting for github.com…</span>
          : r.latest ? (<><EventTag type={r.latest.type} /><span className="w-ellipsis">{r.latest.number ? `#${r.latest.number} ` : ''}{r.latest.title}</span><em>{ago(r.latest.at, now)}</em></>)
          : <span className="w-muted">No recent activity</span>}
      </div>
    </div>
  );
}

export function GithubTracker({ cfg, initial }: { cfg: WidgetConfig; initial?: TrackerSnapshot | null }) {
  const api = '/api/github-tracker?' + cfg.repos.map((r) => 'repo=' + encodeURIComponent(r)).join('&');
  const { data, error, lastOk, nextAt } = usePoll<TrackerSnapshot>(api, cfg.refresh, initial || null, initial ? Date.parse(initial.generatedAt) : null);
  const now = useNow(1000);
  const seen = useRef<Set<string>>(new Set());
  const firstLoad = useRef(true);

  const feed = useMemo(() => (data?.feed || []).slice(0, 8), [data]);
  const fresh = useMemo(() => {
    const f = new Set<string>();
    for (const e of feed) { const k = e.url + e.type; if (!seen.current.has(k)) { if (!firstLoad.current) f.add(k); seen.current.add(k); } }
    if (feed.length) firstLoad.current = false;
    return f;
  }, [feed]);

  const latest = data?.feed[0] || null;
  const colorOf = (slug: string) => data?.repos.find((r) => r.slug === slug)?.color || 'var(--accent)';
  const n = cfg.repos.length;
  const cols = n <= 3 ? n : 3;
  const compact = n > 3;
  const leader = data ? [...data.repos].sort((a, b) => (b.merged24h || 0) - (a.merged24h || 0))[0] : null;
  const secs = nextAt && now ? Math.max(0, Math.round((nextAt - now) / 1000)) : null;

  const status = (
    <>
      <span className={`w-sync ${error ? 'is-err' : ''}`}>{error ? 'RETRY' : 'SYNC'}</span>
      <span>{lastOk ? `${fmtClock(lastOk)} CT` : 'connecting…'}</span>
      {secs != null ? <span className="w-muted">· next {secs}s</span> : null}
    </>
  );

  return (
    <>
      <Header cfg={cfg} status={status} />
      <div className="w-pills">
        {cfg.repos.map((slug, i) => (
          <span key={slug} className="w-pill" style={{ ['--rc' as string]: colorOf(slug) }}><span>{short(slug)}</span>{i < n - 1 ? null : null}</span>
        ))}
        <span className="w-pills-note">{n} repos · live public GitHub data · refresh {cfg.refresh}s</span>
      </div>
      <main className="w-body w-gh">
        <section className="w-col-left">
          <div className="w-card w-hero" style={{ ['--rc' as string]: latest ? colorOf(latest.repo) : 'var(--accent)' }}>
            <div className="w-card-title"><span>◆ Latest Drop</span>{latest ? <EventTag type={latest.type} /> : null}</div>
            {latest ? (
              <>
                <div className="w-hero-repo">{latest.repo}</div>
                <div className="w-hero-num">{latest.number ? `#${latest.number}` : 'RELEASE'}</div>
                <div className="w-hero-title">{latest.title}</div>
                <div className="w-hero-meta">{latest.author ? `by @${latest.author} · ` : ''}{ago(latest.at, now)}{latest.at ? ` · ${fmtShort(Date.parse(latest.at))} CT` : ''}</div>
              </>
            ) : <div className="w-hero-title w-muted">Loading live GitHub data…</div>}
          </div>
          <div className="w-card w-feed">
            <div className="w-card-title"><span>◆ Live Feed</span><span className="w-muted">newest first</span></div>
            <ul>
              {feed.map((e) => (
                <li key={e.url + e.type} className={fresh.has(e.url + e.type) ? 'is-fresh' : ''}>
                  <i style={{ background: colorOf(e.repo) }} />
                  <div className="w-feed-main">
                    <div className="w-ellipsis"><b>{e.number ? `#${e.number}` : '⬢'}</b> {e.title}</div>
                    <div className="w-feed-meta"><EventTag type={e.type} /><span>{short(e.repo)}</span>{e.author ? <span>@{e.author}</span> : null}<span>{ago(e.at, now)}</span></div>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </section>
        <section className="w-col-right">
          <div className="w-totals">
            <div className="w-card w-total w-total-leader"><span>Leader · merged 24h</span><b style={{ color: leader?.color }}>{leader ? short(leader.slug) : '—'}</b></div>
            <div className="w-card w-total"><span>Merged · 24h</span><b>{fmt(data?.totals.merged24h)}</b></div>
            <div className="w-card w-total"><span>Open PRs</span><b>{fmt(data?.totals.openPRs)}</b></div>
            <div className="w-card w-total"><span>Total Stars</span><b>{fmt(data?.totals.stars)}</b></div>
          </div>
          <div className="w-repos" style={{ gridTemplateColumns: `repeat(${cols}, 1fr)` }}>
            {(data?.repos || cfg.repos.map((slug, i) => ({ slug, color: 'var(--accent)', activity24h: [], latest: null, stars: null, openPRs: null, key: i } as unknown as RepoStats)))
              .map((r) => <RepoCard key={r.slug} r={r} now={now} compact={compact} />)}
          </div>
        </section>
      </main>
    </>
  );
}
