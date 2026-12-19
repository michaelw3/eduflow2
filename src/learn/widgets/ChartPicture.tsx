import { Bag, Bars } from '../figures/ChartDraw';
import { num, useActions, widgets, type WidgetProps } from './registry';

const list = (v: unknown) => String(v ?? '').split(',').filter((x) => x !== '');

/**
 * Data scenes. Bars grow one by one (with their value read out); for a mean the bars rise,
 * then a line shows where they would all be level; a bag shows its balls colour by colour.
 */
function ChartPicture(props: WidgetProps) {
  const v = props.vars;
  if (v.show === 'bag') return <BagScene {...props} />;
  if (v.show === 'mode') return <ModeScene {...props} />;
  const labels = list(v.labels), values = list(v.values).map(Number);
  const mean = v.show === 'mean';
  const total = values.length + (mean ? 1 : 0);
  const { n, act, show } = useActions(Math.max(1, total), null, props, (k) => (k <= values.length ? values[k - 1] : null));
  const sum = values.reduce((s, x) => s + x, 0);
  const avg = values.length ? sum / values.length : 0;
  return (
    <button class="w-chart" onClick={act} disabled={show} aria-label="להוסיף עמודה">
      {values.length ? <Bars labels={labels} values={values} scale={num(v, 'scale') || 1} shown={Math.min(n, values.length)} line={mean && n > values.length ? avg : undefined} /> : <div class="ch-list">{String(v.list ?? '')}</div>}
      <div class="ch-cap" dir="ltr">{mean && n > values.length ? `${sum} ÷ ${values.length} = ${Math.round(avg * 100) / 100}` : ' '}</div>
    </button>
  );
}

/** Mode: equal numbers stack up in their own column, one number per action; the tallest stack wins. */
function ModeScene(props: WidgetProps) {
  const vals = list(props.vars.values).map(Number);
  const groups = [...new Set(vals)].sort((a, b) => a - b).map((x) => ({ x, k: vals.filter((y) => y === x).length }));
  const most = Math.max(...groups.map((g) => g.k));
  const { n, act, show } = useActions(Math.max(1, groups.length), null, props, (i) => `${groups[i - 1].x}: ${groups[i - 1].k}`);
  return (
    <button class="w-chart" onClick={act} disabled={show} aria-label="לסדר לפי מספר">
      <div class="ch-stacks" dir="ltr">
        {groups.map((g, i) => (
          <span key={g.x} class={`ch-stack${i < n ? ' on' : ''}${n >= groups.length && g.k === most ? ' top' : ''}`}>
            {Array.from({ length: g.k }, (_, j) => <i key={j}>{i < n ? g.x : ''}</i>)}
            <b>{g.x}</b>
          </span>
        ))}
      </div>
      <div class="ch-cap">{n >= groups.length ? `הכי הרבה פעמים: ${groups.find((g) => g.k === most)?.x} (${most} פעמים)` : ' '}</div>
    </button>
  );
}

function BagScene(props: WidgetProps) {
  const colors = list(props.vars.colors), counts = list(props.vars.counts).map(Number);
  const { n, act, show } = useActions(Math.max(1, colors.length), null, props, (k) => `${counts[k - 1]} ${colors[k - 1]}`);
  const lit = counts.slice(0, n).reduce((s, x) => s + x, 0);
  const total = counts.reduce((s, x) => s + x, 0);
  return (
    <button class="w-chart" onClick={act} disabled={show} aria-label="לספור כדורים">
      <div class="ch-bag"><Bag colors={colors} counts={counts} lit={lit} /></div>
      <div class="ch-cap">{n ? colors.slice(0, n).map((c, i) => `${counts[i]} ${c}`).join(' · ') + ` (מתוך ${total})` : ' '}</div>
    </button>
  );
}

widgets.register('chartPicture', { label: 'נתונים וסיכוי', component: ChartPicture });
