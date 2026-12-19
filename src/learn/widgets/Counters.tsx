import { num, useActions, widgets, type WidgetProps } from './registry';

/** Counting dots. Addition: tap to add one at a time. Subtraction: tap to take one away. */
function Counters(props: WidgetProps) {
  const a = num(props.vars, 'a');
  const b = num(props.vars, 'b');
  const add = props.vars.op !== '-';
  const { n, act, show } = useActions(b, null, props, (k) => (add ? a + k : a - k));
  const cells = add ? a + b : a;
  const cols = cells <= 10 ? 5 : 10;
  return (
    <button class="w-counters" dir="ltr" style={{ '--cols': cols }} onClick={act} disabled={show} aria-label={add ? 'להוסיף עיגול' : 'להוריד עיגול'}>
      {Array.from({ length: cells }, (_, i) => {
        let cls = 'dot';
        if (add) cls += i < a ? ' on' : i < a + n ? ' added pop' : ' empty';
        else cls += i >= a - n ? ' gone' : ' on';
        return <span key={i} class={cls} />;
      })}
    </button>
  );
}

widgets.register('counters', { label: 'עיגולים לספירה', component: Counters });
