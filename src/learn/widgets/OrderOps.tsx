import { num, useActions, widgets, type WidgetProps } from './registry';

/** Order of operations, step by step: x + a × b -> x + c -> answer. Multiplication goes first. */
function OrderOps(props: WidgetProps) {
  const x = num(props.vars, 'x');
  const a = num(props.vars, 'a');
  const b = num(props.vars, 'b');
  const c = a * b;
  const { n, act, show } = useActions(2, null, props, (k) => (k === 1 ? c : x + c));
  return (
    <button class="w-order" onClick={act} disabled={show} dir="ltr" aria-label="הצעד הבא">
      <div class="ord-line">
        {x} + <span class={`ord-mark${n === 0 ? ' now' : ''}`}>{a} × {b}</span>
      </div>
      {n >= 1 && (
        <div class="ord-line pop">
          = <span class={n === 1 ? 'ord-mark now' : ''}>{x} + {c}</span>
        </div>
      )}
      {n >= 2 && <div class="ord-line ans pop">= {x + c}</div>}
    </button>
  );
}

widgets.register('orderOps', { label: 'סדר פעולות', component: OrderOps });
