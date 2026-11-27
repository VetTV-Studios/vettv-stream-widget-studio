// Original VetTV Studios mark: a CSS/SVG retro TV with antenna + wordmark. No third-party art.
export function VetTVMark({ badge }: { badge: string }) {
  const text = badge || 'VetTV';
  const tvSplit = /tv$/i.test(text) && text.length > 2;
  return (
    <div className="w-brand">
      <svg className="w-brand-tv" viewBox="0 0 64 56" aria-hidden="true">
        <path d="M22 4 L32 14 L42 4" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
        <rect x="3" y="14" width="58" height="39" rx="9" fill="none" stroke="currentColor" strokeWidth="5" />
        <rect x="11" y="21" width="34" height="25" rx="5" fill="currentColor" opacity=".35" />
        <circle cx="52" cy="27" r="3.5" fill="currentColor" /><circle cx="52" cy="39" r="3.5" fill="currentColor" />
      </svg>
      <span className="w-brand-word">
        {tvSplit ? (<>{text.slice(0, -2)}<b>{text.slice(-2)}</b></>) : <b>{text}</b>}
      </span>
    </div>
  );
}
