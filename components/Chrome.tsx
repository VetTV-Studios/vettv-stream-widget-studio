'use client';
import type { ReactNode } from 'react';
import type { WidgetConfig } from '@/lib/config.ts';
import { VetTVMark } from './Brand.tsx';
import { fmtClock, useNow } from './hooks.ts';

export function LiveClock() {
  const now = useNow(1000);
  return <div className="w-clock" data-clock>{now == null ? '--:--:--' : fmtClock(now)}<small>CT</small></div>;
}

export function Header({ cfg, status }: { cfg: WidgetConfig; status: ReactNode }) {
  return (
    <header className="w-header">
      <div className="w-h-left">
        <VetTVMark badge={cfg.badge} />
        <div className="w-titles">
          <h1 className="w-title">{cfg.title}</h1>
          {cfg.subtitle ? <div className="w-subtitle">{cfg.subtitle}</div> : null}
        </div>
      </div>
      <div className="w-h-right">
        <div className="w-clock-row">
          <div className="w-live"><i />LIVE</div>
          <LiveClock />
        </div>
        <div className="w-status">{status}</div>
      </div>
    </header>
  );
}

export function Footer({ cfg }: { cfg: WidgetConfig }) {
  return (
    <footer className="w-footer">
      <span className="w-footer-dot" />
      <span>{cfg.disclaimer || 'VetTV Studios'}</span>
    </footer>
  );
}

