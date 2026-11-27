'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  TEMPLATES, THEMES, MIN_REFRESH, MAX_REFRESH, clampRefresh, decodeConfig, defaultConfig, normalizeRepos, widgetPath,
  type CardState, type TemplateId, type ThemeId, type WidgetConfig,
} from '@/lib/config.ts';
import { VetTVMark } from './Brand.tsx';

type RawKey = 'repos' | 'milestones' | 'headlines' | 'cards' | 'items';

function toRaw(c: WidgetConfig): Record<RawKey, string> {
  return {
    repos: c.repos.join('\n'),
    milestones: c.milestones.map((m) => `${m.done ? '[x]' : '[ ]'} ${m.label}`).join('\n'),
    headlines: c.headlines.join('\n'),
    cards: c.cards.map((k) => `${k.label} | ${k.value} | ${k.state}`).join('\n'),
    items: c.items.join('\n'),
  };
}
const lines = (s: string) => s.split('\n').map((x) => x.trim()).filter(Boolean);
function fromRaw(key: RawKey, s: string, c: WidgetConfig): WidgetConfig {
  switch (key) {
    case 'repos': return { ...c, repos: normalizeRepos(lines(s)) };
    case 'milestones': return { ...c, milestones: lines(s).slice(0, 8).map((l) => { const m = l.match(/^\[(x| )?\]\s*/i); return { done: !!m && /x/i.test(m[1] || ''), label: m ? l.slice(m[0].length) : l }; }) };
    case 'headlines': return { ...c, headlines: lines(s).slice(0, 10) };
    case 'cards': return { ...c, cards: lines(s).slice(0, 4).map((l) => { const [label = '', value = '', st = 'info'] = l.split('|').map((x) => x.trim()); return { label, value, state: (['ok', 'warn', 'down', 'info'].includes(st) ? st : 'info') as CardState }; }) };
    case 'items': return { ...c, items: lines(s).slice(0, 20) };
  }
}

function TemplateGlyph({ id }: { id: TemplateId }) {
  if (id === 'github') return <svg viewBox="0 0 48 32"><rect x="2" y="4" width="14" height="24" rx="2" /><rect x="18" y="12" width="12" height="16" rx="2" /><rect x="32" y="8" width="14" height="20" rx="2" /></svg>;
  if (id === 'countdown') return <svg viewBox="0 0 48 32"><rect x="2" y="6" width="9" height="20" rx="2" /><rect x="14" y="6" width="9" height="20" rx="2" /><rect x="26" y="6" width="9" height="20" rx="2" /><rect x="38" y="6" width="8" height="20" rx="2" /></svg>;
  if (id === 'windows') return <svg viewBox="0 0 48 32"><rect x="10" y="3" width="13" height="12" rx="1" /><rect x="25" y="3" width="13" height="12" rx="1" /><rect x="10" y="17" width="13" height="12" rx="1" /><rect x="25" y="17" width="13" height="12" rx="1" /></svg>;
  return <svg viewBox="0 0 48 32"><rect x="2" y="4" width="30" height="16" rx="2" /><rect x="34" y="4" width="12" height="16" rx="2" /><rect x="2" y="24" width="44" height="5" rx="2" /></svg>;
}

export function Studio() {
  const [cfg, setCfg] = useState<WidgetConfig>(() => defaultConfig('github'));
  const [raw, setRaw] = useState<Record<RawKey, string>>(() => toRaw(defaultConfig('github')));
  const [origin, setOrigin] = useState('');
  const [copied, setCopied] = useState<'idle' | 'ok' | 'err'>('idle');
  const [previewSrc, setPreviewSrc] = useState(() => widgetPath(defaultConfig('github')));
  const boxRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.4);

  // Load from ?t=… on the studio URL so configs are shareable/editable.
  useEffect(() => {
    setOrigin(window.location.origin);
    if (window.location.search.length > 1) { const c = decodeConfig(window.location.search); setCfg(c); setRaw(toRaw(c)); }
  }, []);

  const path = useMemo(() => widgetPath(cfg), [cfg]);
  const fullUrl = (origin || '') + path;

  // Debounced preview reload so typing doesn't thrash the iframe.
  useEffect(() => {
    const id = setTimeout(() => {
      setPreviewSrc(path);
      window.history.replaceState(null, '', '/?' + path.split('?')[1]);
    }, 450);
    return () => clearTimeout(id);
  }, [path]);

  useEffect(() => {
    const el = boxRef.current; if (!el) return;
    const ro = new ResizeObserver(() => setScale(el.clientWidth / 1920));
    ro.observe(el); return () => ro.disconnect();
  }, []);

  const set = <K extends keyof WidgetConfig>(k: K, v: WidgetConfig[K]) => setCfg((c) => ({ ...c, [k]: v }));
  const setList = (k: RawKey, s: string) => { setRaw((r) => ({ ...r, [k]: s })); setCfg((c) => fromRaw(k, s, c)); };
  const pickTemplate = (t: TemplateId) => {
    if (t === cfg.template) return;
    const d = defaultConfig(t);
    // keep the creator's brand + theme choices when switching templates
    // keep a custom disclaimer, but swap template-default disclaimers (e.g. the Microsoft one for Windows)
    const prevDefault = defaultConfig(cfg.template);
    const next = { ...d, theme: cfg.theme, badge: cfg.badge,
      disclaimer: cfg.disclaimer === prevDefault.disclaimer ? d.disclaimer : cfg.disclaimer,
      refresh: cfg.refresh === prevDefault.refresh ? d.refresh : cfg.refresh };
    setCfg(next); setRaw(toRaw(next));
  };

  const copy = async () => {
    try {
      if (navigator.clipboard && window.isSecureContext) await navigator.clipboard.writeText(fullUrl);
      else {
        const ta = document.createElement('textarea'); ta.value = fullUrl; ta.style.position = 'fixed'; ta.style.opacity = '0';
        document.body.appendChild(ta); ta.select(); const ok = document.execCommand('copy'); ta.remove(); if (!ok) throw new Error('copy failed');
      }
      setCopied('ok');
    } catch { setCopied('err'); }
    setTimeout(() => setCopied('idle'), 2200);
  };

  return (
    <div className="st-app">
      <header className="st-top">
        <div className="st-brand"><VetTVMark badge="VetTV" /><div><b>Stream Widget Studio</b><span>24/7 browser-source widgets · OBS + Upstream.so · 1920×1080</span></div></div>
        <div className="st-top-right"><span className="st-chip">v1 · local</span><span className="st-chip st-chip-ok">frame-ancestors *</span></div>
      </header>

      <div className="st-main">
        <aside className="st-panel">
          <section>
            <h2>1 · Template</h2>
            <div className="st-tpls">
              {TEMPLATES.map((t) => (
                <button key={t.id} type="button" className={`st-tpl ${cfg.template === t.id ? 'on' : ''}`} onClick={() => pickTemplate(t.id)} data-template={t.id}>
                  <TemplateGlyph id={t.id} /><div><b>{t.name}</b><span>{t.blurb}</span></div>
                </button>
              ))}
            </div>
          </section>

          <section>
            <h2>2 · Theme</h2>
            <div className="st-themes">
              {THEMES.map((t) => (
                <button key={t.id} type="button" className={`st-theme st-theme-${t.id} ${cfg.theme === t.id ? 'on' : ''}`} onClick={() => set('theme', t.id as ThemeId)} data-theme={t.id}>
                  <i /><b>{t.name}</b><span>{t.blurb}</span>
                </button>
              ))}
            </div>
          </section>

          <section>
            <h2>3 · Inputs</h2>
            <div className="st-grid2">
              <label className="st-span2">Title<input value={cfg.title} maxLength={80} onChange={(e) => set('title', e.target.value)} /></label>
              <label className="st-span2">Subtitle<input value={cfg.subtitle} maxLength={140} onChange={(e) => set('subtitle', e.target.value)} /></label>
              <label>Channel / brand badge<input value={cfg.badge} maxLength={16} onChange={(e) => set('badge', e.target.value)} /></label>
              <label>Refresh (seconds)<input type="number" min={MIN_REFRESH} max={MAX_REFRESH} value={cfg.refresh} onChange={(e) => set('refresh', clampRefresh(Number(e.target.value)))} /></label>
            </div>

            {cfg.template === 'github' && (
              <label>Public GitHub repos (owner/repo, one per line, max 6)
                <textarea rows={4} value={raw.repos} onChange={(e) => setList('repos', e.target.value)} spellCheck={false} />
                <small>{cfg.repos.length} valid · read from github.com public PR pages + releases.atom, cached 60s server-side, no token</small>
              </label>
            )}

            {cfg.template === 'countdown' && (<>
              <div className="st-grid2">
                <label>Target (America/Chicago)<input type="datetime-local" value={cfg.target} onChange={(e) => e.target.value && set('target', e.target.value.slice(0, 16))} /></label>
                <label>Tagline<input value={cfg.tagline} maxLength={120} onChange={(e) => set('tagline', e.target.value)} /></label>
              </div>
              <label>Milestones (prefix [x] when done, max 8)
                <textarea rows={5} value={raw.milestones} onChange={(e) => setList('milestones', e.target.value)} />
              </label>
            </>)}

            {cfg.template === 'ticker' && (<>
              <label>Headline deck (one per line, rotates every 8s)
                <textarea rows={3} value={raw.headlines} onChange={(e) => setList('headlines', e.target.value)} />
              </label>
              <label>Status cards (Label | Value | ok/warn/down/info, max 4)
                <textarea rows={4} value={raw.cards} onChange={(e) => setList('cards', e.target.value)} spellCheck={false} />
              </label>
              <label>Breaking ticker items (one per line)
                <textarea rows={3} value={raw.items} onChange={(e) => setList('items', e.target.value)} />
              </label>
              <label>Optional RSS / Atom feed URL<input value={cfg.feed} placeholder="https://example.com/feed.xml" onChange={(e) => set('feed', e.target.value.trim())} /></label>
            </>)}

            {cfg.template === 'windows' && (
              <label>Architecture
                <select value={cfg.winArch} onChange={(e) => set('winArch', e.target.value as WidgetConfig['winArch'])}>
                  <option value="all">x64 + ARM64</option><option value="amd64">x64 only</option><option value="arm64">ARM64 only</option>
                </select>
                <small>Live build metadata from api.uupdump.net/listid.php, cached 5 min server-side. Channels: Future Platforms (ex-Canary), Experimental (ex-Dev), Beta, Release Preview, Retail. No Microsoft files are hosted or proxied.</small>
              </label>
            )}

            <label>Disclaimer line<input value={cfg.disclaimer} maxLength={200} onChange={(e) => set('disclaimer', e.target.value)} /></label>
          </section>
        </aside>

        <section className="st-preview-col">
          <div className="st-preview-head">
            <h2>Live preview · 1920×1080</h2>
            <span>{TEMPLATES.find((t) => t.id === cfg.template)?.name} · {THEMES.find((t) => t.id === cfg.theme)?.name}</span>
          </div>
          <div className="st-preview" ref={boxRef}>
            <iframe title="Widget preview" src={previewSrc} width={1920} height={1080} style={{ transform: `scale(${scale})` }} />
          </div>
          <div className="st-url">
            <code data-url>{fullUrl}</code>
            <button type="button" className="st-copy" onClick={copy} data-copy>
              {copied === 'ok' ? '✓ Copied' : copied === 'err' ? 'Copy failed: select the URL' : 'Copy 1080p Browser-Source URL'}
            </button>
          </div>
          <div className="st-tips">
            <div><b>OBS</b> Sources → Browser → paste URL · Width 1920 · Height 1080 · enable “Refresh browser when scene becomes active”.</div>
            <div><b>Upstream.so</b> Stream Designer → Browser layer → paste URL · full-canvas 1920×1080. Run music in Upstream’s Audio tab.</div>
            <div><a href={path} target="_blank" rel="noreferrer">Open widget full-size ↗</a></div>
          </div>
        </section>
      </div>
    </div>
  );
}
