import { MathText } from '../screens/MathText';
import { num, useActions, widgets, type WidgetProps, type Vars } from './registry';

const A = '#7B61FF', B = '#FF8A3D', GONE = '#E3DDFB';
interface Bar { d: number; label?: string; cells: (string | null)[]; texts?: string[] }
/** One action = a list of [bar, cell, color] paints. */
type Paint = [number, number, string];

const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
const lcm = (a: number, b: number) => (a / gcd(a, b)) * b;
const range = (from: number, to: number) => Array.from({ length: Math.max(0, to - from) }, (_, i) => from + i);
const bar = (d: number, label?: string, texts?: string[]): Bar => ({ d, label, cells: Array(d).fill(null), texts });

/** Builds the bars and the paint steps for each Learn scene ("show" in the vars). */
function plan(v: Vars): { bars: Bar[]; steps: Paint[][]; result: string } {
  const n = num(v, 'n'), d = num(v, 'd') || 1;
  switch (v.show) {
    case 'compare': {
      const n2 = num(v, 'n2'), d2 = num(v, 'd2') || 1;
      return { bars: [bar(d, `${n}/${d}`), bar(d2, `${n2}/${d2}`)], steps: [range(0, n).map((i) => [0, i, A]), range(0, n2).map((i) => [1, i, B])], result: '' };
    }
    case 'equiv': {
      const k = num(v, 'k') || 2;
      return { bars: [bar(d, `${n}/${d}`), bar(d * k, `${n * k}/${d * k}`)], steps: [range(0, n).map((i) => [0, i, A]), range(0, n * k).map((i) => [1, i, A])], result: `${n}/${d} = ${n * k}/${d * k}` };
    }
    case 'add':
    case 'sub': {
      const a = num(v, 'a'), b = num(v, 'b');
      const add = v.show === 'add';
      return {
        bars: [bar(d)],
        steps: [range(0, a).map((i) => [0, i, A]), add ? range(a, a + b).map((i) => [0, i, B]) : range(a - b, a).map((i) => [0, i, GONE])],
        result: add ? `${a}/${d} + ${b}/${d} = ${a + b}/${d}` : `${a}/${d} − ${b}/${d} = ${a - b}/${d}`
      };
    }
    case 'of': {
      const N = num(v, 'N');
      const unit = N / d;
      return { bars: [bar(d, String(N), Array(d).fill(String(unit)))], steps: range(0, n).map((i) => [[0, i, A]]), result: `${n} × ${unit} = ${n * unit}` };
    }
    case 'mixed': {
      const wholes = Math.ceil(n / d);
      const bars = range(0, wholes).map(() => bar(d));
      return { bars, steps: range(0, wholes).map((w) => range(0, Math.min(d, n - w * d)).map((i) => [w, i, w === wholes - 1 && n % d ? B : A] as Paint)), result: `${n}/${d} = ${Math.floor(n / d)}${n % d ? ` ${n % d}/${d}` : ''}` };
    }
    case 'common': {
      const a = num(v, 'a'), b = num(v, 'b'), c = num(v, 'c'), e = num(v, 'e');
      const L = lcm(b, e);
      const plus = v.sign !== '−';
      const ta = a * (L / b), tc = c * (L / e);
      return {
        bars: [bar(b, `${a}/${b}`), bar(e, `${c}/${e}`), bar(L, `${L}`)],
        steps: [
          range(0, a).map((i) => [0, i, A]),
          range(0, c).map((i) => [1, i, B]),
          plus ? [...range(0, ta).map((i): Paint => [2, i, A]), ...range(ta, ta + tc).map((i): Paint => [2, i, B])] : [...range(0, ta).map((i): Paint => [2, i, A]), ...range(ta - tc, ta).map((i): Paint => [2, i, GONE])]
        ],
        result: `${ta}/${L} ${plus ? '+' : '−'} ${tc}/${L} = ${plus ? ta + tc : ta - tc}/${L}`
      };
    }
    case 'div': {
      const a = num(v, 'a'), b = num(v, 'b'), c = num(v, 'c'), e = num(v, 'e');
      const L = lcm(b, e);
      const ta = a * (L / b), chunk = c * (L / e);
      const wholes = Math.max(1, Math.ceil(ta / L));
      const bars = range(0, wholes).map(() => bar(L));
      const steps: Paint[][] = [range(0, ta).map((i) => [Math.floor(i / L), i % L, GONE] as Paint)];
      for (let s = 0, k = 0; s < ta; s += chunk, k++) steps.push(range(s, Math.min(ta, s + chunk)).map((i) => [Math.floor(i / L), i % L, k % 2 ? B : A] as Paint));
      return { bars, steps, result: `${a}/${b} ÷ ${c}/${e} = ${String(v.ans ?? '')}` };
    }
    default:
      return { bars: [bar(d, `${n}/${d}`)], steps: range(0, n).map((i) => [[0, i, A]]), result: `${n}/${d}` };
  }
}

/**
 * Fraction bars for every fraction scene: shading parts, equal fractions, adding and taking away,
 * a fraction of an amount, mixed numbers, common denominators and dividing by a fraction.
 */
function FractionBars(props: WidgetProps) {
  const { bars, steps, result } = plan(props.vars);
  const { n, act, show } = useActions(steps.length, null, props);
  const painted = bars.map((b) => ({ ...b, cells: [...b.cells] }));
  for (const step of steps.slice(0, n)) for (const [bi, ci, color] of step) if (painted[bi]) painted[bi].cells[ci] = color;
  return (
    <button class="w-fbars" onClick={act} disabled={show} dir="ltr" aria-label="לצבוע חלק">
      {painted.map((b, bi) => (
        <div key={bi} class="fb-row">
          <div class="fb-bar">
            {b.cells.map((c, ci) => (
              <span key={ci} class="fb-cell" style={{ background: c ?? '#fff' }}>
                {b.texts?.[ci] ?? ''}
              </span>
            ))}
          </div>
          {b.label && <span class="fb-label"><MathText text={b.label} /></span>}
        </div>
      ))}
      <div class={`fb-result${n >= steps.length && result ? ' on' : ''}`}>{n >= steps.length && result ? <MathText text={result} /> : ' '}</div>
    </button>
  );
}

/** Multiplying fractions as an area: a/b of the columns, c/e of the rows, the overlap is the answer. */
function FractionArea(props: WidgetProps) {
  const a = num(props.vars, 'a'), b = num(props.vars, 'b') || 1, c = num(props.vars, 'c'), e = num(props.vars, 'e') || 1;
  const { n, act, show } = useActions(3, null, props);
  const W = 200, H = 140;
  return (
    <button class="w-farea" onClick={act} disabled={show} dir="ltr" aria-label="לצבוע">
      <svg viewBox={`0 0 ${W + 4} ${H + 4}`} width="210" aria-hidden="true">
        {range(0, b * e).map((i) => {
          const col = i % b, row = Math.floor(i / b);
          const inA = n >= 1 && col < a, inC = n >= 2 && row < c;
          const both = n >= 3 && col < a && row < c;
          const fill = both ? '#3CC4A8' : inA && inC ? '#B48CFF' : inA ? '#C9BEFF' : inC ? '#FFD2B0' : '#fff';
          return <rect key={i} x={2 + (col * W) / b} y={2 + (row * H) / e} width={W / b} height={H / e} fill={fill} stroke="#3B2E8C" stroke-width="1.5" />;
        })}
      </svg>
      <div class={`fb-result${n >= 3 ? ' on' : ''}`}>{n >= 3 ? <MathText text={`${a}/${b} × ${c}/${e} = ${a * c}/${b * e}`} /> : ' '}</div>
    </button>
  );
}

widgets.register('fractionBars', { label: 'פסי שברים', component: FractionBars });
widgets.register('fractionArea', { label: 'שטח של שברים', component: FractionArea });
