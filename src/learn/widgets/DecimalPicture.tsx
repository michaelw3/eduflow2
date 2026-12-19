import { Grid100 } from '../figures/GridFigure';
import { num, useActions, widgets, type WidgetProps } from './registry';

/** Hundred grid: each action shades one more column (a tenth), then the loose hundredths. */
function GridScene(props: WidgetProps) {
  const units = num(props.vars, 'units');
  const tens = Math.floor(units / 10), ones = units % 10;
  const steps = tens + (ones ? 1 : 0);
  const { n, act, show } = useActions(steps, null, props, (k) => (k <= tens ? `${k} עשיריות` : `${units} מאיות`));
  const shaded = n <= tens ? n * 10 : units;
  return (
    <button class="w-dec" onClick={act} disabled={show} dir="ltr" aria-label="לצבוע">
      <Grid100 n={shaded} size={140} />
      <div class="dec-read">{n >= steps ? `0.${String(units).padStart(2, '0')}` : `0.${String(Math.min(shaded, 99)).padStart(2, '0')}`}</div>
    </button>
  );
}

/** Lining up the decimal point: both numbers padded to the same places, then the sum or difference. */
function ColumnScene(props: WidgetProps) {
  const a = String(props.vars.aL ?? props.vars.a), b = String(props.vars.bL ?? props.vars.b);
  const sign = String(props.vars.sign ?? '+');
  const ans = String(props.vars.ans ?? '');
  const { n, act, show } = useActions(2, null, props);
  return (
    <button class="w-dec col" onClick={act} disabled={show} dir="ltr" aria-label="ליישר את הנקודה">
      <div class="dec-col">
        <span>{a}</span>
        <span>{sign} {b}</span>
        <span class="line" />
        <span class="ans">{n >= 2 ? ans : ''}</span>
      </div>
      <div class="dec-tip">{n >= 1 ? 'נקודה מתחת לנקודה' : ' '}</div>
    </button>
  );
}

/** Comparing: both numbers padded to the same places and lined up; the first place that differs lights up. */
function AlignScene(props: WidgetProps) {
  const a = String(props.vars.aL ?? props.vars.a), b = String(props.vars.bL ?? props.vars.b);
  const { n, act, show } = useActions(2, null, props);
  let at = 0;
  while (at < a.length && a[at] === b[at]) at++;
  const row = (t: string) => (
    <span class="dec-row">
      {[...t].map((c, i) => <i key={i} class={n >= 2 && i === at ? 'hit' : ''}>{c}</i>)}
    </span>
  );
  return (
    <button class="w-dec col" onClick={act} disabled={show} dir="ltr" aria-label="ליישר את המספרים">
      <div class="dec-col">{row(n >= 1 ? a : String(props.vars.a))}{row(n >= 1 ? b : String(props.vars.b))}</div>
      <div class="dec-tip">{n >= 2 ? 'כאן הם שונים' : n >= 1 ? 'מוסיפים אפסים בסוף' : ' '}</div>
    </button>
  );
}

/** Decimal × number: multiply without the points first, then count the places back. */
function MulPointScene(props: WidgetProps) {
  const a = String(props.vars.a), b = String(props.vars.b);
  const raw = num(props.vars, 'raw'), pts = num(props.vars, 'pts');
  const ans = String(props.vars.ans ?? '');
  const { n, act, show } = useActions(2, null, props);
  const bare = (t: string) => t.replace('.', '').replace(/^0+(?=\d)/, '');
  return (
    <button class="w-dec" onClick={act} disabled={show} dir="ltr" aria-label="לכפול בלי נקודה">
      <div class="dec-shift small">{n >= 1 ? `${bare(a)} × ${bare(b)} = ${raw}` : `${a} × ${b}`}</div>
      <div class="dec-read">{n >= 2 ? ans : ' '}</div>
      <div class="dec-tip">{n >= 2 ? `${pts} ספרות אחרי הנקודה` : ' '}</div>
    </button>
  );
}

/** × or ÷ by 10, 100, 1000: the digits slide across the place-value columns, one place per action. */
function ShiftScene(props: WidgetProps) {
  const a = String(props.vars.a);
  const moves = num(props.vars, 'moves');
  const right = props.vars.op === '×';
  const { n, act, show } = useActions(moves, null, props);
  const [w, f = ''] = a.split('.');
  const digits = (w + f).replace(/^0+(?=\d)/, '');
  const point = w.replace(/^0+(?=\d)/, '').length + (right ? n : -n);
  let text = digits;
  if (point <= 0) text = `0.${'0'.repeat(-point)}${digits}`;
  else if (point >= digits.length) text = digits + '0'.repeat(point - digits.length);
  else text = `${digits.slice(0, point)}.${digits.slice(point)}`;
  text = text.replace(/^0+(?=\d)/, '');
  if (text.includes('.')) text = text.replace(/0+$/, '').replace(/\.$/, '');
  return (
    <button class="w-dec" onClick={act} disabled={show} dir="ltr" aria-label="להזיז מקום">
      <div class="dec-shift">{text}</div>
      <div class="dec-tip">{moves ? `${right ? '→' : '←'} ${n} / ${moves}` : ''}</div>
    </button>
  );
}

/** A 100% bar in ten parts labelled with the amount; shading pc% shows the answer. */
function PercentScene(props: WidgetProps) {
  const pc = num(props.vars, 'pc'), N = num(props.vars, 'N') || 100;
  const steps = Math.max(1, Math.round(pc / 10) || 1);
  const { n, act, show } = useActions(steps, null, props);
  const part = N / 10;
  const asPct = props.vars.cells === 'pct';
  const shadedPct = n >= steps ? pc : n * 10;
  return (
    <button class="w-dec" onClick={act} disabled={show} dir="ltr" aria-label="לצבוע">
      <div class="pc-bar">
        <span class="pc-fill" style={{ width: `${shadedPct}%` }} />
        {Array.from({ length: 10 }, (_, i) => (
          <span key={i} class="pc-cell">{asPct ? '10%' : Number.isInteger(part) ? part : ''}</span>
        ))}
      </div>
      <div class="dec-tip">{`${shadedPct}% = ${(N * shadedPct) / 100}`}</div>
    </button>
  );
}

/** Ratio as groups: each action adds one group of a and b. */
function RatioScene(props: WidgetProps) {
  const a = num(props.vars, 'a'), b = num(props.vars, 'b'), k = num(props.vars, 'k') || 1;
  const { n, act, show } = useActions(k, null, props, (g) => `${g * a} ו-${g * b}`);
  return (
    <button class="w-dec ratio" onClick={act} disabled={show} dir="ltr" aria-label="להוסיף קבוצה">
      <div class="ratio-groups">
        {Array.from({ length: Math.max(1, n) }, (_, g) => (
          <span key={g} class={`ratio-g${n === 0 ? ' ghost' : ''}`}>
            {Array.from({ length: a }, (_, i) => <i key={`a${i}`} class="ra" />)}
            {Array.from({ length: b }, (_, i) => <i key={`b${i}`} class="rb" />)}
          </span>
        ))}
      </div>
      <div class="dec-tip">{`${n * a} : ${n * b}`}</div>
    </button>
  );
}

function DecimalPicture(props: WidgetProps) {
  switch (props.vars.show) {
    case 'column': return <ColumnScene {...props} />;
    case 'shift': return <ShiftScene {...props} />;
    case 'align': return <AlignScene {...props} />;
    case 'mulPoint': return <MulPointScene {...props} />;
    case 'percent': return <PercentScene {...props} />;
    case 'ratio': return <RatioScene {...props} />;
    default: return <GridScene {...props} />;
  }
}

widgets.register('decimalPicture', { label: 'עשרוניים ואחוזים', component: DecimalPicture });
