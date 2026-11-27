'use client';
import { useEffect, useMemo, useState } from 'react';
import type { WidgetConfig } from '@/lib/config.ts';
import type { FeedItem } from '@/lib/feed.ts';
import { Header } from '../Chrome.tsx';
import { ago, fmtClock, useNow, usePoll } from '../hooks.ts';

interface FeedResp { title: string; items: FeedItem[]; fetchedAt: string }

export function Ticker({ cfg }: { cfg: WidgetConfig }) {
  const feedApi = cfg.feed ? '/api/feed?url=' + encodeURIComponent(cfg.feed) : null;
  const { data, error, lastOk } = usePoll<FeedResp>(feedApi, cfg.refresh);
  const now = useNow(1000);

  const deck = useMemo(() => {
    const live = (data?.items || []).slice(0, 6).map((i) => ({ text: i.title, at: i.at, src: data?.title || 'Feed' }));
    const custom = cfg.headlines.map((h) => ({ text: h, at: null as string | null, src: cfg.badge || 'VetTV' }));
    const all = [...live, ...custom];
    return all.length ? all : [{ text: cfg.title, at: null, src: cfg.badge }];
  }, [data, cfg.headlines, cfg.title, cfg.badge]);

  const [idx, setIdx] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setIdx((i) => i + 1), 8000);
    return () => clearInterval(id);
  }, []);
  const cur = deck[idx % deck.length];

  const crawl = useMemo(() => {
    const xs = [...cfg.items, ...(data?.items || []).slice(0, 10).map((i) => i.title)];
    return xs.length ? xs : [cfg.subtitle || cfg.title];
  }, [cfg.items, data, cfg.subtitle, cfg.title]);
  const crawlSecs = Math.max(30, crawl.join(' ').length * 0.22);

  const list = deck.slice(0, 7);
  const status = feedApi
    ? (<><span className={`w-sync ${error ? 'is-err' : ''}`}>{error ? 'RETRY' : 'FEED'}</span><span>{lastOk ? `${fmtClock(lastOk)} CT` : 'connecting…'}</span></>)
    : (<><span className="w-sync">ON AIR</span><span>{cfg.badge || 'VetTV'} desk</span></>);

  return (
    <>
      <Header cfg={cfg} status={status} />
      <main className="w-body w-tk">
        <section className="w-tk-left">
          <div className="w-card w-tk-deck">
            <div className="w-card-title"><span>◆ Top Story</span><span className="w-muted">{(idx % deck.length) + 1} / {deck.length}</span></div>
            <div key={idx} className="w-tk-headline">
              <div className="w-tk-src">{cur.src}{cur.at ? ` · ${ago(cur.at, now)}` : ''}</div>
              <div className="w-tk-text">{cur.text}</div>
            </div>
            <div className="w-tk-dots">{deck.map((_, i) => <i key={i} className={i === idx % deck.length ? 'on' : ''} />)}</div>
          </div>
          <div className="w-tk-cards" style={{ gridTemplateColumns: `repeat(${Math.max(1, Math.min(cfg.cards.length, 4))}, 1fr)` }}>
            {cfg.cards.slice(0, 4).map((c, i) => (
              <div key={i} className={`w-card w-tk-card st-${c.state}`}>
                <span className="w-tk-card-label"><i />{c.label}</span>
                <b>{c.value}</b>
              </div>
            ))}
          </div>
        </section>
        <aside className="w-card w-tk-list">
          <div className="w-card-title"><span>◆ Headlines</span><span className="w-muted">{feedApi ? 'live feed + desk' : 'desk'}</span></div>
          <ol>
            {list.map((h, i) => (
              <li key={i + h.text} className={i === idx % deck.length ? 'is-on' : ''}>
                <span className="w-tk-n">{String(i + 1).padStart(2, '0')}</span>
                <div><div className="w-tk-li-text">{h.text}</div><div className="w-muted">{h.src}{h.at ? ` · ${ago(h.at, now)}` : ''}</div></div>
              </li>
            ))}
          </ol>
        </aside>
      </main>
      <div className="w-crawl">
        <div className="w-crawl-tag">BREAKING</div>
        <div className="w-crawl-track">
          <div className="w-crawl-move" style={{ animationDuration: `${crawlSecs}s` }}>
            {[0, 1].map((k) => (
              <span key={k} className="w-crawl-run" aria-hidden={k === 1}>
                {crawl.map((t, i) => <span key={i}><b>◆</b>{t}</span>)}
              </span>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}
