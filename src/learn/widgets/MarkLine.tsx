import { useActions, widgets, type WidgetProps } from './registry';

const niceStep = (span: number) => {
  for (const s of [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000, 2500, 5000, 10000, 25000, 50000, 100000]) if (span / s <= 10) return s;
  return 10 ** Math.ceil(Math.log10(span / 10));
};
const fmt = (v: number, scale: number) => {
  const x = v / scale;
  const t = scale > 1 ? String(Number(x.toFixed(Math.round(Math.log10(scale))))) : x.toLocaleString('en-US');
  return x < 0 ? `−${t.replace('-', '')}` : t;
};

/**
 * A number line from `lo` to `hi` with points (`pts`, comma separated) placed one per action.
 * With `hop` the points are joined by jumps (skip counting); for rounding (one point between
 * two round numbers) a last action shows the middle and the nearer end.
 * Decimals are passed as whole numbers with `scale` (12.14 = 1214 with scale 100), so the
 * tick maths stays exact.
 */
function MarkLine(props: WidgetProps) {
  const lo = Number(props.vars.lo ?? 0);
  const hi = Number(props.vars.hi ?? 10);
  const pts = String(props.vars.pts ?? '').split(',').filter(Boolean).map(Number);
  const hop = !!props.vars.hop;
  const scale = Number(props.vars.scale ?? 1) || 1;
  const label = (v: number) => fmt(v, scale);
  const rounding = !hop && pts.length === 1;
  const total = pts.length + (rounding ? 1 : 0);
  const { n, act, show } = useActions(total, null, props, (k) => (k <= pts.length ? label(pts[k - 1]) : null));
  const W = 340, pad = 22;
  const span = hi - lo || 1;
  const x = (v: number) => pad + ((v - lo) / span) * (W - pad * 2);
  const step = niceStep(span);
  const ticks: number[] = [];
  // Nice ticks, minus any that would crowd the two ends' labels.
  for (let v = Math.ceil(lo / step) * step; v <= hi; v += step) if (v === lo || v === hi || (v - lo > step * 0.4 && hi - v > step * 0.4)) ticks.push(v);
  if (!ticks.includes(lo)) ticks.unshift(lo);
  if (!ticks.includes(hi)) ticks.push(hi);
  const mid = (lo + hi) / 2;
  const near = rounding && pts[0] - lo >= hi - pts[0] ? hi : lo;
  const small = ticks.length > 9;
  return (
    <button class="w-markline" onClick={act} disabled={show} aria-label="לסמן על הציר">
      <svg viewBox={`0 0 ${W} 104`} width="100%" dir="ltr" aria-hidden="true">
        <line x1={pad - 8} y1="66" x2={W - pad + 8} y2="66" stroke="#B9AEF5" stroke-width="3" stroke-linecap="round" />
        {ticks.map((v) => (
          <g key={v}>
            <line x1={x(v)} y1="58" x2={x(v)} y2="74" stroke={v === 0 ? '#FF8A3D' : '#5B3FD9'} stroke-width={v === 0 ? 3 : 2} />
            <text x={x(v)} y="94" text-anchor="middle" font-size={small ? 10 : 12} font-weight="700" fill="#5A6080">{scale > 1 && ticks.length > 6 && v !== lo && v !== hi && v !== mid ? '' : label(v)}</text>
          </g>
        ))}
        {rounding && n > pts.length && (
          <g>
            <line x1={x(mid)} y1="50" x2={x(mid)} y2="80" stroke="#FF8A3D" stroke-width="2" stroke-dasharray="4 3" />
            <path d={`M${x(pts[0])} 50 Q${(x(pts[0]) + x(near)) / 2} 26 ${x(near)} 54`} fill="none" stroke="#3CC4A8" stroke-width="3" />
            <circle cx={x(near)} cy="66" r="9" fill="#3CC4A8" stroke="#fff" stroke-width="3" />
          </g>
        )}
        {hop &&
          pts.slice(1, n).map((v, i) => {
            const from = pts[i];
            return <path key={i} d={`M${x(from)} 56 Q${(x(from) + x(v)) / 2} 22 ${x(v)} 56`} fill="none" stroke="#FF8A3D" stroke-width="2.5" />;
          })}
        {pts.slice(0, n).map((v, i) => (
          <g key={`p${i}`}>
            <circle cx={x(v)} cy="66" r="7" fill={i === pts.length - 1 && hop ? '#3CC4A8' : '#5B3FD9'} stroke="#fff" stroke-width="2" />
            <text x={x(v)} y="44" text-anchor="middle" font-size="13" font-weight="800" fill="#5B3FD9">{label(v)}</text>
          </g>
        ))}
      </svg>
    </button>
  );
}

widgets.register('markLine', { label: 'ציר המספרים', component: MarkLine });
