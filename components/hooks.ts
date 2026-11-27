'use client';
import { useEffect, useRef, useState } from 'react';
import { CT_ZONE } from '@/lib/config.ts';

/** Current epoch ms, ticking every `every` ms. null until mounted (avoids SSR/client clock mismatch). */
export function useNow(every = 1000): number | null {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    let id: ReturnType<typeof setTimeout>;
    const tick = () => { setNow(Date.now()); id = setTimeout(tick, every - (Date.now() % every) + 5); };
    id = setTimeout(tick, every - (Date.now() % every) + 5);
    return () => clearTimeout(id);
  }, [every]);
  return now;
}

const clockFmt = new Intl.DateTimeFormat('en-US', { timeZone: CT_ZONE, hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' });
const shortFmt = new Intl.DateTimeFormat('en-US', { timeZone: CT_ZONE, hour: 'numeric', minute: '2-digit' });
const dateFmt = new Intl.DateTimeFormat('en-US', { timeZone: CT_ZONE, weekday: 'short', month: 'short', day: 'numeric' });
export const fmtClock = (ms: number) => clockFmt.format(ms);
export const fmtShort = (ms: number) => shortFmt.format(ms);
export const fmtDate = (ms: number) => dateFmt.format(ms);

export function ago(iso: string | null | undefined, now: number | null): string {
  if (!iso || now == null) return '';
  const s = Math.max(0, Math.round((now - Date.parse(iso)) / 1000));
  if (s < 60) return `${s}s ago`;
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
}

export interface Poll<T> { data: T | null; error: string | null; lastOk: number | null; nextAt: number | null }

/** Background JSON poll that keeps the last good payload on screen (no flicker, no blanking on errors). */
export function usePoll<T>(url: string | null, seconds: number, initial: T | null = null, initialAt: number | null = null): Poll<T> {
  // initialAt must be deterministic (e.g. snapshot.generatedAt) so SSR and hydration render the same text.
  const [state, setState] = useState<Poll<T>>({ data: initial, error: null, lastOk: initial ? initialAt : null, nextAt: null });
  const urlRef = useRef(url);
  useEffect(() => {
    urlRef.current = url;
    if (!url) return;
    let stop = false; let timer: ReturnType<typeof setTimeout>;
    const run = async () => {
      try {
        const r = await fetch(url, { cache: 'no-store' });
        const j = await r.json();
        if (!r.ok || j.error) throw new Error(j.error || 'HTTP ' + r.status);
        if (!stop) setState({ data: j as T, error: null, lastOk: Date.now(), nextAt: Date.now() + seconds * 1000 });
      } catch (e) {
        if (!stop) setState((s) => ({ ...s, error: (e as Error).message, nextAt: Date.now() + seconds * 1000 }));
      }
      if (!stop) timer = setTimeout(run, seconds * 1000);
    };
    run();
    return () => { stop = true; clearTimeout(timer); };
  }, [url, seconds]);
  return state;
}
