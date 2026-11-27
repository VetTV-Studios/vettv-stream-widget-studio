'use client';
import { useEffect, useState, type ReactNode } from 'react';
import type { WidgetConfig } from '@/lib/config.ts';
import { Backdrop } from './Backdrop.tsx';
import { Footer } from './Chrome.tsx';
import { GithubTracker } from './templates/GithubTracker.tsx';
import { Countdown } from './templates/Countdown.tsx';
import { Ticker } from './templates/Ticker.tsx';
import { WindowsTracker } from './templates/WindowsTracker.tsx';

/** Fixed 1920x1080 stage; scales down to fit if the viewport is smaller (studio preview, small windows). */
function Stage({ children, theme }: { children: ReactNode; theme: string }) {
  const [scale, setScale] = useState(1);
  useEffect(() => {
    const fit = () => setScale(Math.min(window.innerWidth / 1920, window.innerHeight / 1080));
    fit(); window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, []);
  return (
    <div className={`w-stage theme-${theme}`} style={{ transform: scale === 1 ? undefined : `scale(${scale})` }} data-widget-stage>
      {children}
    </div>
  );
}

export function Widget({ cfg, initial }: { cfg: WidgetConfig; initial?: unknown }) {
  return (
    <Stage theme={cfg.theme}>
      <Backdrop theme={cfg.theme} />
      {cfg.template === 'github' ? <GithubTracker cfg={cfg} initial={initial as never} />
        : cfg.template === 'countdown' ? <Countdown cfg={cfg} />
        : cfg.template === 'windows' ? <WindowsTracker cfg={cfg} initial={initial as never} />
        : <Ticker cfg={cfg} />}
      <Footer cfg={cfg} />
    </Stage>
  );
}
