import { num, useActions, widgets, type WidgetProps } from './registry';

/**
 * Divisibility rules, shown on the number itself: the digits the rule looks at light up
 * (last digit, last two digits, or the digit sum), then the verdict appears.
 */
function DivCheck(props: WidgetProps) {
  const n = num(props.vars, 'num');
  const d = num(props.vars, 'd');
  const digits = String(n).split('');
  const sumRule = d === 3 || d === 9 || d === 6;
  const lastTwo = d === 4;
  const lit = (i: number) => (sumRule ? true : lastTwo ? i >= digits.length - 2 : i === digits.length - 1);
  const sum = digits.reduce((s, c) => s + Number(c), 0);
  const { n: k, act, show } = useActions(2, null, props);
  const ok = n % d === 0;
  return (
    <button class="w-divcheck" onClick={act} disabled={show} dir="ltr" aria-label="לבדוק התחלקות">
      <div class="dc-num">
        {digits.map((c, i) => (
          <span key={i} class={k >= 1 && lit(i) ? 'lit' : ''}>{c}</span>
        ))}
        <span class="dc-d"> ÷ {d}</span>
      </div>
      <div class="dc-step">{k >= 1 ? (sumRule ? `${digits.join(' + ')} = ${sum}` : lastTwo ? `${n % 100} ÷ 4` : `${digits[digits.length - 1]}`) : ' '}</div>
      <div class={`dc-verdict${k >= 2 ? (ok ? ' yes' : ' no') : ''}`}>{k >= 2 ? (ok ? '✓' : `✗ (${n % d})`) : ' '}</div>
    </button>
  );
}

widgets.register('divCheck', { label: 'סימני התחלקות', component: DivCheck });
