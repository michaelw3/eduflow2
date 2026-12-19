import { figures, type FigureProps } from './registry';

/** A hundred grid with n squares shaded (filled column by column, like tenths then hundredths). */
export function Grid100({ n, size = 150 }: { n: number; size?: number }) {
  const c = size / 10;
  return (
    <svg viewBox={`0 0 ${size + 2} ${size + 2}`} width={size} height={size} aria-label={`${n} ריבועים צבועים מתוך 100`}>
      {Array.from({ length: 100 }, (_, i) => {
        const col = Math.floor(i / 10), row = i % 10;
        return <rect key={i} x={1 + col * c} y={1 + row * c} width={c} height={c} fill={i < n ? '#7B61FF' : '#fff'} stroke="#3B2E8C" stroke-width={0.6} />;
      })}
      <rect x="1" y="1" width={size} height={size} fill="none" stroke="#3B2E8C" stroke-width="2" />
    </svg>
  );
}

figures.register('grid100', ({ figure }: FigureProps) => <Grid100 n={Number(figure.n)} />);
