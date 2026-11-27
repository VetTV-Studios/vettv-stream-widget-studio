'use client';
import { ctWallToUtc, formatCountdown, type WidgetConfig } from '@/lib/config.ts';
import { Header } from '../Chrome.tsx';
import { fmtDate, fmtShort, useNow } from '../hooks.ts';

export function Countdown({ cfg }: { cfg: WidgetConfig }) {
  const now = useNow(1000);
  const target = ctWallToUtc(cfg.target);
  const cd = now == null ? null : formatCountdown(target - now);
  const done = cfg.milestones.filter((m) => m.done).length;
  const total = cfg.milestones.length;
  const pct = total ? Math.round((done / total) * 100) : 0;
  const nextIdx = cfg.milestones.findIndex((m) => !m.done);
  const when = Number.isNaN(target) ? 'invalid target' : `${fmtDate(target)} · ${fmtShort(target)} CT`;

  const status = (<><span className="w-sync">TARGET</span><span>{when}</span></>);
  const tiles: [string, string][] = cd ? [[cd.d, 'Days'], [cd.h, 'Hours'], [cd.m, 'Minutes'], [cd.s, 'Seconds']] : [['-', 'Days'], ['--', 'Hours'], ['--', 'Minutes'], ['--', 'Seconds']];

  return (
    <>
      <Header cfg={cfg} status={status} />
      <main className={`w-body w-cd ${total ? '' : 'no-ms'}`}>
        <section className="w-card w-cd-main">
          <div className="w-card-title"><span>◆ {cd?.done ? 'It’s live' : 'Countdown'}</span><span className="w-muted">America/Chicago</span></div>
          <div className={`w-cd-tiles ${cd && cd.d.length > 2 ? 'is-wide' : ''}`} data-countdown>
            {tiles.map(([v, l], i) => (
              <div key={l} className="w-cd-tile-wrap">
                <div className="w-cd-tile"><span>{v}</span></div>
                <div className="w-cd-label">{l}</div>
                {i < 3 ? <div className="w-cd-colon">:</div> : null}
              </div>
            ))}
          </div>
          <div className="w-cd-when">{cd?.done ? 'The wait is over' : `Drops ${when}`}</div>
          {cfg.tagline ? <div className="w-cd-tagline">{cfg.tagline}</div> : null}
        </section>
        {total ? (
          <aside className="w-card w-cd-ms">
            <div className="w-card-title"><span>◆ Milestones</span><span className="w-muted">{done}/{total}</span></div>
            <div className="w-progress"><div style={{ width: pct + '%' }} /><span>{pct}%</span></div>
            <ol>
              {cfg.milestones.map((m, i) => (
                <li key={i} className={m.done ? 'is-done' : i === nextIdx ? 'is-next' : ''}>
                  <span className="w-check">{m.done ? '✓' : i === nextIdx ? '▶' : ''}</span>
                  <span className="w-ms-label">{m.label}</span>
                  {i === nextIdx ? <em>NEXT</em> : null}
                </li>
              ))}
            </ol>
            <div className="w-cd-next">
              <span className="w-label">{nextIdx >= 0 ? 'Next milestone' : 'All milestones'}</span>
              <b>{nextIdx >= 0 ? cfg.milestones[nextIdx].label : 'Complete ✓'}</b>
            </div>
          </aside>
        ) : null}
      </main>
    </>
  );
}
