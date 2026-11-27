export function Sparkline({ data, color, w = 300, h = 70, fill = true }: { data: number[]; color: string; w?: number; h?: number; fill?: boolean }) {
  const max = Math.max(1, ...data);
  const n = Math.max(2, data.length);
  const pts = data.map((v, i) => [(i / (n - 1)) * w, h - 4 - (v / max) * (h - 10)] as const);
  const line = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');
  return (
    <svg className="w-spark" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" aria-hidden="true">
      {fill ? <path d={`${line} L${w} ${h} L0 ${h}Z`} fill={color} opacity=".18" /> : null}
      <path d={line} fill="none" stroke={color} strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}
