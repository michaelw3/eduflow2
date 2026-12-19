import { num, useActions, widgets, type WidgetProps } from './registry';

const parts = (n: number) =>
  String(n)
    .split('')
    .map((d, i, all) => Number(d) * 10 ** (all.length - 1 - i))
    .filter((v) => v > 0);

/**
 * The area model for bigger multiplications: 23 × 4 = (20 × 4) + (3 × 4).
 * Each action works out one part; the last adds them up.
 */
function AreaModel(props: WidgetProps) {
  const a = num(props.vars, 'a');
  const b = num(props.vars, 'b');
  const pa = parts(a);
  const pb = parts(b);
  const cells = pb.flatMap((y) => pa.map((x) => ({ x, y, v: x * y })));
  const total = cells.length + 1;
  const { n, act, show } = useActions(total, null, props, (k) => (k <= cells.length ? cells[k - 1].v : a * b));
  const sum = cells.reduce((s, c) => s + c.v, 0);
  return (
    <button class="w-area" onClick={act} disabled={show} dir="ltr" aria-label="לחשב חלק">
      <div class="area-grid" style={{ gridTemplateColumns: `auto ${pa.map((x) => `${Math.max(1, Math.log10(x + 1))}fr`).join(' ')}` }}>
        <span />
        {pa.map((x) => (
          <span key={`h${x}`} class="area-head">{x}</span>
        ))}
        {pb.map((y, yi) => [
          <span key={`r${y}`} class="area-head">{y}</span>,
          ...pa.map((x, xi) => {
            const idx = yi * pa.length + xi;
            return (
              <span key={`${x}-${y}`} class={`area-cell${idx < n ? ' on pop' : ''}`}>
                {idx < n ? x * y : `${x}×${y}`}
              </span>
            );
          })
        ])}
      </div>
      <div class={`area-sum${n >= total ? ' on' : ''}`}>{n >= total ? `${cells.map((c) => c.v).join(' + ')} = ${sum}` : ' '}</div>
    </button>
  );
}

widgets.register('areaModel', { label: 'מפרקים לחלקים', component: AreaModel });
