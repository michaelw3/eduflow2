import { figures, type FigureProps } from './registry';

/** A bar or a circle cut into d equal parts with n of them shaded. */
function FractionFigure({ figure }: FigureProps) {
  const n = Number(figure.n), d = Number(figure.d);
  if (figure.shape === 'circle') {
    const r = 44, c = 50;
    const pt = (i: number) => [c + r * Math.sin((2 * Math.PI * i) / d), c - r * Math.cos((2 * Math.PI * i) / d)];
    return (
      <svg viewBox="0 0 100 100" aria-label={`עיגול מחולק ל-${d} חלקים`}>
        {Array.from({ length: d }, (_, i) => {
          const [x1, y1] = pt(i), [x2, y2] = pt(i + 1);
          return <path key={i} d={`M${c} ${c} L${x1} ${y1} A${r} ${r} 0 0 1 ${x2} ${y2} Z`} fill={i < n ? '#7B61FF' : '#fff'} stroke="#3B2E8C" stroke-width="1.6" stroke-linejoin="round" />;
        })}
      </svg>
    );
  }
  const W = 300, H = 70;
  return (
    <svg viewBox={`0 0 ${W + 4} ${H + 4}`} aria-label={`פס מחולק ל-${d} חלקים`}>
      {Array.from({ length: d }, (_, i) => (
        <rect key={i} x={2 + (i * W) / d} y="2" width={W / d} height={H} fill={i < n ? '#7B61FF' : '#fff'} stroke="#3B2E8C" stroke-width="2" />
      ))}
    </svg>
  );
}

figures.register('fraction', FractionFigure);
