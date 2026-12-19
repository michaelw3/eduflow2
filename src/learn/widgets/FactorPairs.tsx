import { num, useActions, widgets, type WidgetProps } from './registry';

/** Every rectangle that n squares can make, one per action. A prime makes only the 1 × n strip. */
function FactorPairs(props: WidgetProps) {
  const n = num(props.vars, 'num');
  const pairs: [number, number][] = [];
  for (let a = 1; a * a <= n; a++) if (n % a === 0) pairs.push([a, n / a]);
  const { n: k, act, show } = useActions(pairs.length, null, props, (i) => `${pairs[i - 1][0]} כפול ${pairs[i - 1][1]}`);
  const cell = Math.max(5, Math.min(14, Math.floor(230 / n)));
  return (
    <button class="w-factors" onClick={act} disabled={show} dir="ltr" aria-label="לבנות מלבן">
      {pairs.slice(0, Math.max(k, 0)).map(([a, b]) => (
        <div key={a} class="fp-item">
          <svg width={Math.min(240, b * Math.max(cell, 5))} height={a * Math.max(cell, 5)} viewBox={`0 0 ${b} ${a}`} preserveAspectRatio="none" aria-hidden="true">
            {Array.from({ length: a * b }, (_, i) => (
              <rect key={i} x={(i % b) + 0.08} y={Math.floor(i / b) + 0.08} width="0.84" height="0.84" rx="0.15" fill={pairs.length === 1 ? '#FF8A3D' : '#5B3FD9'} />
            ))}
          </svg>
          <b>{a} × {b}</b>
        </div>
      ))}
      {k === 0 && <div class="fp-empty">{n}</div>}
    </button>
  );
}

widgets.register('factorPairs', { label: 'בונים מלבנים', component: FactorPairs });
