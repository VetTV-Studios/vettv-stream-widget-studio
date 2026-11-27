import type { Metadata } from 'next';
import { decodeConfig } from '@/lib/config.ts';
import { getTrackerSnapshot, type TrackerSnapshot } from '@/lib/github.ts';
import { getWindowsSnapshot, type WinSnapshot } from '@/lib/windows.ts';
import { Widget } from '@/components/Widget.tsx';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'VetTV Widget · 1080p' };

type SP = Record<string, string | string[] | undefined>;

async function prefetch(repos: string[]): Promise<TrackerSnapshot | null> {
  // Best effort: give the first paint real numbers if the cache is warm or github.com answers fast.
  const timeout = new Promise<null>((r) => setTimeout(() => r(null), 3500));
  return Promise.race([getTrackerSnapshot(repos).catch(() => null), timeout]);
}

async function prefetchWindows(arch: 'all' | 'amd64' | 'arm64'): Promise<WinSnapshot | null> {
  const timeout = new Promise<null>((r) => setTimeout(() => r(null), 3500));
  return Promise.race([getWindowsSnapshot(arch).catch(() => null), timeout]);
}

export default async function WidgetPage({ searchParams }: { searchParams: Promise<SP> }) {
  const cfg = decodeConfig(await searchParams);
  const initial = cfg.template === 'github' ? await prefetch(cfg.repos) : cfg.template === 'windows' ? await prefetchWindows(cfg.winArch) : null;
  return (
    <div className="w-root">
      <style>{'html,body{margin:0;padding:0;overflow:hidden;background:#000;width:100%;height:100%}::-webkit-scrollbar{display:none}'}</style>
      <Widget cfg={cfg} initial={initial} />
    </div>
  );
}
