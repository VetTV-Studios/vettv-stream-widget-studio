'use client';
import { useMemo, useRef } from 'react';
import type { WidgetConfig } from '@/lib/config.ts';
import { WIN_CHANNELS, channelName, type WinBuild, type WinChannel, type WinSnapshot } from '@/lib/windows.ts';
import { Header } from '../Chrome.tsx';
import { ago, fmtClock, fmtDate, fmtShort, useNow, usePoll } from '../hooks.ts';

const colorOf = (c: WinChannel) => WIN_CHANNELS.find((x) => x.id === c)?.color || 'var(--accent)';
const archLabel = (a: string) => (a === 'amd64' ? 'x64' : a === 'arm64' ? 'ARM64' : a);

function ChannelTag({ c }: { c: WinChannel }) {
  return <span className="w-tag w-wb-tag" style={{ ['--wc' as string]: colorOf(c) }}>{WIN_CHANNELS.find((x) => x.id === c)?.short || c}</span>;
}
function Arches({ b }: { b: WinBuild }) {
  return <span className="w-wb-arches">{b.arch.map((a) => <span key={a} className="w-wb-arch">{archLabel(a)}</span>)}</span>;
}
const when = (iso: string | null, now: number | null) => (iso ? `${fmtDate(Date.parse(iso))} · ${fmtShort(Date.parse(iso))} CT · ${ago(iso, now)}` : 'date n/a');

export function WindowsTracker({ cfg, initial }: { cfg: WidgetConfig; initial?: WinSnapshot | null }) {
  const api = '/api/windows-builds' + (cfg.winArch !== 'all' ? `?arch=${cfg.winArch}` : '');
  const { data, error, lastOk, nextAt } = usePoll<WinSnapshot>(api, cfg.refresh, initial || null, initial ? Date.parse(initial.generatedAt) : null);
  const now = useNow(1000);
  const seen = useRef<Set<string>>(new Set());
  const firstLoad = useRef(true);

  const recent = useMemo(() => (data?.recent || []).slice(0, 5), [data]);
  const fresh = useMemo(() => {
    const f = new Set<string>();
    for (const b of recent) { if (!seen.current.has(b.key)) { if (!firstLoad.current) f.add(b.key); seen.current.add(b.key); } }
    if (recent.length) firstLoad.current = false;
    return f;
  }, [recent]);

  const latest = data?.latest || null;
  const secs = nextAt && now ? Math.max(0, Math.round((nextAt - now) / 1000)) : null;
  const ins = data ? (['future', 'experimental', 'beta'] as WinChannel[]).map((c) => data.channels[c]).filter(Boolean) as WinBuild[] : [];
  const newestInsider = ins.sort((a, b) => (b.created || '').localeCompare(a.created || ''))[0] || null;

  const status = (
    <>
      <span className={`w-sync ${error ? 'is-err' : ''}`}>{error ? 'RETRY' : data?.stale ? 'CACHED' : 'SYNC'}</span>
      <span>{lastOk ? `${fmtClock(lastOk)} CT` : 'connecting…'}</span>
      {secs != null ? <span className="w-muted">· next {secs}s</span> : null}
    </>
  );

  return (
    <>
      <Header cfg={cfg} status={status} />
      <div className="w-pills">
        {WIN_CHANNELS.map((c) => (
          <span key={c.id} className="w-pill" style={{ ['--rc' as string]: c.color }}><span>{c.short}</span></span>
        ))}
        <span className="w-pills-note">{cfg.winArch === 'all' ? 'x64 + ARM64' : archLabel(cfg.winArch)} · UUP dump metadata · refresh {cfg.refresh}s</span>
      </div>
      <main className="w-body w-gh w-wb">
        <section className="w-col-left">
          <div className="w-card w-hero" style={{ ['--rc' as string]: latest ? colorOf(latest.channel) : 'var(--accent)' }}>
            <div className="w-card-title"><span>◆ Latest Drop</span>{latest ? <ChannelTag c={latest.channel} /> : null}</div>
            {latest ? (
              <>
                <div className="w-hero-repo">{latest.family} · {channelName(latest.channel)}</div>
                <div className="w-hero-num w-wb-hero-num">{latest.build}</div>
                <div className="w-hero-title">{latest.title}</div>
                <div className="w-hero-meta"><Arches b={latest} /> {when(latest.created, now)}</div>
              </>
            ) : <div className="w-hero-title w-muted">{error ? 'UUP dump is busy, retrying…' : 'Loading live Windows builds…'}</div>}
          </div>
          <div className="w-card w-feed">
            <div className="w-card-title"><span>◆ Recent Drops</span><span className="w-muted">newest first</span></div>
            <ul>
              {recent.map((b) => (
                <li key={b.key} className={fresh.has(b.key) ? 'is-fresh' : ''}>
                  <i style={{ background: colorOf(b.channel) }} />
                  <div className="w-feed-main">
                    <div className="w-ellipsis"><b>{b.build}</b> {b.title.replace(/\s*\([\d.]+\)\s*$/, '')}</div>
                    <div className="w-feed-meta"><ChannelTag c={b.channel} /><span>{b.arch.map(archLabel).join(' + ')}</span><span>{ago(b.created, now)}</span></div>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </section>
        <section className="w-col-right">
          <div className="w-totals">
            <div className="w-card w-total w-total-leader"><span>Newest Insider</span><b style={{ color: newestInsider ? colorOf(newestInsider.channel) : undefined }}>{newestInsider ? newestInsider.build : '—'}</b></div>
            <div className="w-card w-total"><span>Drops · 7 days</span><b>{data ? data.counts.last7d : '—'}</b></div>
            <div className="w-card w-total"><span>Insider · 7 days</span><b>{data ? data.counts.insider7d : '—'}</b></div>
            <div className="w-card w-total"><span>Retail Win 11</span><b>{data?.channels.retail?.build.split('.')[0] || '—'}</b></div>
          </div>
          <div className="w-wb-channels">
            {WIN_CHANNELS.map((c) => {
              const b = data?.channels[c.id] || null;
              return (
                <div key={c.id} className="w-card w-wb-ch" style={{ ['--wc' as string]: c.color }}>
                  <div className="w-wb-ch-name"><b>{c.short}</b><span>{c.legacy}</span></div>
                  <div className="w-wb-ch-build">{b ? b.build : '—'}</div>
                  <div className="w-wb-ch-meta">
                    {b ? (<><Arches b={b} /><span className="w-ellipsis">{b.created ? fmtDate(Date.parse(b.created)) : b.family}</span><em>{ago(b.created, now)}</em></>)
                      : <span className="w-muted">{data ? 'No recent build' : 'Waiting for UUP dump…'}</span>}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </main>
    </>
  );
}
