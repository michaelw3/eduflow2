import { num, useActions, widgets, type WidgetProps } from './registry';

const NAMES: Record<number, string> = { 1: 'אחדות', 10: 'עשרות', 100: 'מאות', 1000: 'אלפים', 10000: 'עשרות אלפים', 100000: 'מאות אלפים', 1000000: 'מיליונים' };

/**
 * A place-value chart. Each action drops the next digit into its column (biggest place first)
 * and shows what it is worth; at the end the number is written as a sum of its parts.
 */
function PlaceValue(props: WidgetProps) {
  const n = num(props.vars, 'num') || num(props.vars, 'n');
  const digits = String(n).split('').map(Number);
  const places = digits.map((_, i) => 10 ** (digits.length - 1 - i));
  const mark = num(props.vars, 'place');
  const { n: k, act, show } = useActions(digits.length, null, props, (i) => digits[i - 1] * places[i - 1]);
  const parts = digits.map((d, i) => d * places[i]).filter((v) => v > 0);
  return (
    <button class="w-place" onClick={act} disabled={show} dir="ltr" aria-label="להוסיף ספרה לטבלה">
      <div class="pv-cols" style={{ gridTemplateColumns: `repeat(${digits.length}, minmax(0, 1fr))` }}>
        {places.map((p, i) => (
          <div key={p} class={`pv-col${i < k ? ' on' : ''}${mark === p ? ' mark' : ''}`}>
            <span class="pv-name">{NAMES[p] ?? p}</span>
            <span class="pv-digit">{i < k ? digits[i] : ''}</span>
            <span class="pv-val">{i < k ? (digits[i] * p).toLocaleString('en-US') : ''}</span>
          </div>
        ))}
      </div>
      <div class={`pv-sum${k >= digits.length ? ' on' : ''}`}>{k >= digits.length ? `${n.toLocaleString('en-US')} = ${parts.map((v) => v.toLocaleString('en-US')).join(' + ')}` : ' '}</div>
    </button>
  );
}

widgets.register('placeValue', { label: 'טבלת ערך המקום', component: PlaceValue });
