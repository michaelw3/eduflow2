import { num, useActions, widgets, type WidgetProps } from './registry';

const digitsOf = (n: number) => String(n).split('').reverse().map(Number);

interface Plan {
  cols: number;
  /** Result digit per column, right to left. */
  out: number[];
  /** Carry written above each column (addition), by column. */
  carries: number[];
  /** Top digits after borrowing, per step (subtraction): snapshot after solving column i. */
  tops: number[][];
  /** First column where something moves between columns (1-based action), or null. */
  restAt: number | null;
}

export function planColumns(op: '+' | '-', a: number, b: number): Plan {
  const da = digitsOf(a);
  const db = digitsOf(b);
  if (op === '+') {
    const ans = a + b;
    const cols = digitsOf(ans).length;
    const out: number[] = [];
    const carries: number[] = Array(cols + 1).fill(0);
    let carry = 0;
    let restAt: number | null = null;
    for (let i = 0; i < cols; i++) {
      const s = (da[i] ?? 0) + (db[i] ?? 0) + carry;
      out.push(s % 10);
      carry = s >= 10 ? 1 : 0;
      if (carry) {
        carries[i + 1] = 1;
        restAt ??= i + 1;
      }
    }
    return { cols, out, carries, tops: [], restAt };
  }
  const cols = da.length;
  const top = [...da];
  const out: number[] = [];
  const tops: number[][] = [];
  let restAt: number | null = null;
  for (let i = 0; i < cols; i++) {
    const need = db[i] ?? 0;
    if (top[i] < need) {
      let j = i + 1;
      while (j < cols && top[j] === 0) j++;
      top[j] -= 1;
      for (let k = j - 1; k > i; k--) top[k] += 9;
      top[i] += 10;
      restAt ??= i + 1;
    }
    out.push(top[i] - need);
    tops.push([...top]);
  }
  return { cols, out, carries: [], tops, restAt };
}

/** Column addition and subtraction: each action solves one column, right to left. */
function Column(props: WidgetProps) {
  const a = num(props.vars, 'a');
  const b = num(props.vars, 'b');
  const op = props.vars.op === '-' ? '-' : '+';
  const plan = planColumns(op, a, b);
  const { n, act, show } = useActions(plan.cols, plan.restAt, props, (k) => plan.out[k - 1]);
  const da = digitsOf(a);
  const db = digitsOf(b);
  const ans = op === '+' ? a + b : a - b;
  const ansLen = digitsOf(ans).length;
  const idx = Array.from({ length: plan.cols }, (_, i) => plan.cols - 1 - i);
  const topNow = op === '-' && n > 0 ? plan.tops[n - 1] : null;
  return (
    <button class="w-column" onClick={act} disabled={show} aria-label="לפתור עמודה" dir="ltr">
      <div class="col-grid" style={{ '--cols': plan.cols + 1 }}>
        <span />
        {idx.map((i) => {
          const carry = op === '+' && plan.carries[i] === 1 && n >= i;
          const changed = topNow && topNow[i] !== da[i];
          return (
            <span class="small-mark" key={`m${i}`}>
              {op === '+' ? (carry ? '1' : '') : changed ? topNow![i] : ''}
            </span>
          );
        })}
        <span />
        {idx.map((i) => (
          <span key={`a${i}`} class={topNow && topNow[i] !== da[i] ? 'struck' : ''}>
            {i < da.length ? da[i] : ''}
          </span>
        ))}
        <span class="op">{op === '+' ? '+' : '−'}</span>
        {idx.map((i) => (
          <span key={`b${i}`}>{i < db.length ? db[i] : ''}</span>
        ))}
        <span class="rule" style={{ gridColumn: `1 / span ${plan.cols + 1}` }} />
        <span />
        {idx.map((i) => (
          <span key={`r${i}`} class={`res${i === n - 1 && !show ? ' pop' : ''}`}>
            {i < n && (i < ansLen || i === 0) ? plan.out[i] : ''}
          </span>
        ))}
      </div>
    </button>
  );
}

widgets.register('column', { label: 'תרגיל במאונך', component: Column });
