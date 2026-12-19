import { Clock, Coins, Ruler } from '../figures/MeasureDraw';
import { num, useActions, widgets, type WidgetProps } from './registry';

/** Clock: the minute hand walks round in 5-minute steps (or to the half / quarter) while the hour hand creeps. */
function ClockScene(props: WidgetProps) {
  const h = num(props.vars, 'h'), m = num(props.vars, 'm');
  const step = m % 15 === 0 ? 15 : 5;
  const steps = Math.max(1, m / step);
  const { n, act, show } = useActions(m === 0 ? 1 : steps, null, props, (k) => (m === 0 ? `${h}` : `${k * step} דקות`));
  const shown = m === 0 ? 0 : Math.min(m, n * step);
  return (
    <button class="w-measure" onClick={act} disabled={show} aria-label="להזיז את המחוג">
      <Clock h={h} m={shown} size={160} />
      <div class="ms-cap" dir="ltr">{n ? `${h}:${String(shown).padStart(2, '0')}` : ' '}</div>
    </button>
  );
}

/** Ruler: one centimetre lights up per action, counted from the start of the object. */
function RulerScene(props: WidgetProps) {
  const a = num(props.vars, 'a'), b = num(props.vars, 'b');
  const len = Math.ceil(b - a);
  const { n, act, show } = useActions(len, null, props, (k) => Math.min(k, b - a));
  return (
    <button class="w-measure" onClick={act} disabled={show} aria-label="למדוד">
      <Ruler a={a} b={b} max={Math.max(10, Math.ceil(b) + 1)} lit={n} />
      <div class="ms-cap">{n ? `${Math.min(n, b - a)} ס״מ` : ' '}</div>
    </button>
  );
}

/** Units: one big unit at a time is broken into small units, adding up. */
function ConvertScene(props: WidgetProps) {
  const A = Number(props.vars.A ?? 1), f = Number(props.vars.factor ?? 1);
  const big = String(props.vars.big ?? ''), small = String(props.vars.small ?? '');
  const toSmall = props.vars.op !== '÷';
  // How many of the big unit there are; up to 6 are drawn one by one, more are drawn as one block and a sum.
  const bigs = toSmall ? A : A / f;
  const few = Number.isInteger(bigs) && bigs <= 6;
  const drawn = few ? Math.max(1, bigs) : 1;
  const steps = few ? drawn : 2;
  const r = (x: number) => Math.round(x * 1000) / 1000;
  const { n, act, show } = useActions(steps, null, props, (k) => (few ? `${r(Math.min(k, bigs) * f)}` : null));
  const cap = !n ? ' ' : few ? `${Math.min(n, bigs)} × ${f} = ${r(Math.min(n, bigs) * f)}` : n < 2 ? `1 ${big} = ${f} ${small}` : toSmall ? `${A} × ${f} = ${r(A * f)}` : `${A} ÷ ${f} = ${r(A / f)}`;
  return (
    <button class="w-measure" onClick={act} disabled={show} aria-label="להמיר">
      <div class="ms-blocks" dir="ltr">
        {Array.from({ length: drawn }, (_, i) => (
          <span key={i} class={`ms-block${i < n ? ' on' : ''}`}>
            <b>1 {big}</b>
            <i>{i < n ? `${f} ${small}` : ''}</i>
          </span>
        ))}
      </div>
      <div class="ms-cap" dir="ltr">{cap}</div>
    </button>
  );
}

/** Money: coins light up one by one with a running total. */
function CoinsScene(props: WidgetProps) {
  const coins = String(props.vars.coins ?? '').split(',').filter(Boolean).map(Number);
  const price = Number(props.vars.price ?? 0), note = Number(props.vars.note ?? 0);
  const changeMode = !coins.length && note > 0;
  const total = changeMode ? 2 : coins.length;
  const { n, act, show } = useActions(Math.max(1, total), null, props, (k) => (changeMode ? null : coins.slice(0, k).reduce((s, c) => s + c, 0)));
  const running = Math.round(coins.slice(0, n).reduce((s, c) => s + c, 0) * 100) / 100;
  return (
    <button class="w-measure" onClick={act} disabled={show} aria-label="לספור כסף">
      {changeMode ? (
        <div class="ms-change" dir="ltr">
          <span>{note} ₪</span>
          <span>{n >= 1 ? `− ${price} ₪` : ''}</span>
          <b>{n >= 2 ? `= ${Math.round((note - price) * 100) / 100} ₪` : ''}</b>
        </div>
      ) : (
        <Coins coins={coins} lit={n} />
      )}
      {!changeMode && <div class="ms-cap">{n ? `${running} ₪` : ' '}</div>}
    </button>
  );
}

/** Time line: the start time, then the duration in hour and minute jumps, then the end. */
function TimelineScene(props: WidgetProps) {
  const sh = String(props.vars.sh ?? ''), eh = String(props.vars.eh ?? ''), dur = String(props.vars.durText ?? '');
  const { n, act, show } = useActions(3, null, props);
  return (
    <button class="w-measure" onClick={act} disabled={show} aria-label="ציר זמן">
      <div class="ms-time" dir="ltr">
        <span class={n >= 1 ? 'on' : ''}>{sh || '•'}</span>
        <i class={n >= 2 ? 'on' : ''}>{n >= 2 ? `+ ${dur}` : '→'}</i>
        <span class={n >= 3 ? 'on' : ''}>{n >= 3 ? eh || '?' : '?'}</span>
      </div>
    </button>
  );
}

function MeasurePicture(props: WidgetProps) {
  switch (props.vars.show) {
    case 'ruler': return <RulerScene {...props} />;
    case 'convert': return <ConvertScene {...props} />;
    case 'coins': return <CoinsScene {...props} />;
    case 'timeline': return <TimelineScene {...props} />;
    default: return <ClockScene {...props} />;
  }
}

widgets.register('measurePicture', { label: 'מדידות', component: MeasurePicture });
