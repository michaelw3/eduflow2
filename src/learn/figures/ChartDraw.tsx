/** Bar charts and bags of balls, shared by data figures and the data Learn widget. */

const BAR_COLORS = ['#7B61FF', '#FF8A3D', '#3CC4A8', '#F25F5C', '#5B7CFA'];
export const BALL_COLORS: Record<string, string> = { אדום: '#F25F5C', כחול: '#5B7CFA', ירוק: '#3CC4A8', צהוב: '#FFC83D' };

export function Bars({ labels, values, scale, shown, line }: { labels: string[]; values: number[]; scale: number; shown?: number; line?: number }) {
  const W = 300, H = 170, left = 30, bottom = 140, top = 12;
  const max = Math.max(...values, line ?? 0);
  const ticks = Math.ceil(max / scale);
  const step = ticks > 10 ? scale * Math.ceil(ticks / 10) : scale;
  const yMax = Math.ceil(max / step) * step || step;
  const y = (v: number) => bottom - (v / yMax) * (bottom - top);
  const bw = (W - left - 10) / labels.length;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" height="100%" style={{ maxWidth: '400px' }} aria-label="דיאגרמת עמודות">
      {Array.from({ length: yMax / step + 1 }, (_, i) => (
        <g key={i}>
          <line x1={left} y1={y(i * step)} x2={W - 6} y2={y(i * step)} stroke="#E3DDFB" stroke-width="1" />
          <text x={left - 5} y={y(i * step) + 3.5} font-size="10" font-weight="700" text-anchor="end" fill="#5A6080">{i * step}</text>
        </g>
      ))}
      {values.map((v, i) => {
        const on = shown === undefined || i < shown;
        return (
          <g key={i}>
            <rect x={left + i * bw + bw * 0.18} y={on ? y(v) : bottom} width={bw * 0.64} height={on ? bottom - y(v) : 0} rx="3" fill={BAR_COLORS[i % 5]} style={{ transition: 'all .3s' }} />
            <text x={left + i * bw + bw / 2} y={bottom + 14} font-size="11" font-weight="700" text-anchor="middle" fill="#3B2E8C">{labels[i]}</text>
          </g>
        );
      })}
      {line !== undefined && <line x1={left} y1={y(line)} x2={W - 6} y2={y(line)} stroke="#3B2E8C" stroke-width="2" stroke-dasharray="5 3" />}
      <line x1={left} y1={bottom} x2={W - 6} y2={bottom} stroke="#3B2E8C" stroke-width="1.5" />
    </svg>
  );
}

export function Bag({ colors, counts, lit }: { colors: string[]; counts: number[]; lit?: number }) {
  const balls = colors.flatMap((c, i) => Array(counts[i]).fill(c) as string[]);
  const per = Math.ceil(Math.sqrt(balls.length * 1.6));
  return (
    <svg viewBox="0 0 160 120" width="100%" height="100%" style={{ maxWidth: '260px' }} aria-label="שקית כדורים">
      <path d="M30 30 Q20 110 40 112 L120 112 Q140 110 130 30 Z" fill="#F7EBDD" stroke="#B88A5A" stroke-width="2.5" />
      <path d="M26 30 Q80 18 134 30" fill="none" stroke="#B88A5A" stroke-width="3" />
      {balls.map((c, i) => {
        const row = Math.floor(i / per), col = i % per;
        const r = Math.min(9, 80 / per / 2 + 2);
        const x = 80 - ((per - 1) * r * 2.1) / 2 + col * r * 2.1;
        const yy = 100 - row * r * 2.1;
        return <circle key={i} cx={x} cy={yy} r={r} fill={BALL_COLORS[c] ?? '#ccc'} stroke={lit !== undefined && i < lit ? '#3B2E8C' : '#fff'} stroke-width={lit !== undefined && i < lit ? 2.5 : 1.5} />;
      })}
    </svg>
  );
}
