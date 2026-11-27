import type { ThemeId } from '@/lib/config.ts';

function Palm({ className }: { className: string }) {
  return (
    <svg className={className} viewBox="0 0 400 900" aria-hidden="true">
      <g fill="currentColor">
        <path d="M196 900 C 200 700 186 520 214 330 L 228 332 C 206 520 222 700 222 900 Z" />
        <path d="M220 330 C 150 270 70 280 10 340 C 80 300 150 300 214 342Z" />
        <path d="M220 330 C 170 230 90 200 30 210 C 110 230 170 270 212 340Z" />
        <path d="M222 328 C 230 230 200 150 150 100 C 190 170 210 250 214 336Z" />
        <path d="M222 330 C 290 250 370 240 400 270 C 340 270 280 300 226 344Z" />
        <path d="M222 330 C 300 300 370 330 398 400 C 340 350 280 340 226 346Z" />
        <path d="M220 334 C 160 340 100 390 80 460 C 120 400 170 370 222 346Z" />
        <path d="M224 330 C 280 200 340 170 380 170 C 330 200 280 260 228 342Z" />
      </g>
    </svg>
  );
}

export function Backdrop({ theme }: { theme: ThemeId }) {
  if (theme === 'synthwave') {
    return (
      <div className="bd bd-synth" aria-hidden="true">
        <div className="bd-sky" />
        <div className="bd-sunglow" />
        <div className="bd-sun" />
        <svg className="bd-mountains" viewBox="0 0 1920 200" preserveAspectRatio="none">
          <path d="M0 200 L0 120 L140 70 L260 120 L420 40 L560 110 L700 80 L860 130 L1040 60 L1200 120 L1340 50 L1500 110 L1660 70 L1800 120 L1920 90 L1920 200Z" fill="#2a0b3d" opacity=".9" />
          <path d="M0 200 L0 150 L200 110 L380 160 L600 120 L820 165 L1000 125 L1240 165 L1420 120 L1640 160 L1920 125 L1920 200Z" fill="#1a0628" />
        </svg>
        <div className="bd-floor"><div className="bd-grid" /></div>
        <Palm className="bd-palm bd-palm-l" />
        <Palm className="bd-palm bd-palm-r" />
        <div className="bd-dim" />
      </div>
    );
  }
  if (theme === 'crt') {
    return (
      <div className="bd bd-crt" aria-hidden="true">
        <div className="bd-phosphor" />
        <div className="bd-scan" />
        <div className="bd-roll" />
        <div className="bd-vignette" />
        <div className="bd-bezel" />
      </div>
    );
  }
  return (
    <div className="bd bd-clean" aria-hidden="true">
      <div className="bd-obsidian" />
      <div className="bd-slash" />
      <div className="bd-dots" />
    </div>
  );
}
