import { num, useActions, widgets, type WidgetProps } from './registry';

interface DivStep {
  /** The number being divided at this step (brought down so far). */
  part: number;
  q: number;
  rest: number;
}

export function planDivision(n: number, d: number): { steps: DivStep[]; q: number; r: number } {
  const ds = String(n).split('').map(Number);
  const steps: DivStep[] = [];
  let carry = 0;
  let started = false;
  for (const digit of ds) {
    const part = carry * 10 + digit;
    const q = Math.floor(part / d);
    if (q > 0) started = true;
    if (started) steps.push({ part, q, rest: part - q * d });
    carry = part - q * d;
  }
  return { steps, q: Math.floor(n / d), r: n % d };
}

/** Long division, one digit of the answer per action: how many times does the divisor fit? */
function LongDivision(props: WidgetProps) {
  const d = num(props.vars, 'a');
  const n = num(props.vars, 'n') || num(props.vars, 'c');
  const plan = planDivision(n, d);
  const { n: k, act, show } = useActions(plan.steps.length, null, props, (i) => plan.steps[i - 1].q);
  const qDigits = plan.steps.slice(0, k).map((s) => s.q).join('');
  return (
    <button class="w-longdiv" onClick={act} disabled={show} dir="ltr" aria-label="הספרה הבאה">
      <div class="ld-top">{qDigits || ' '}{k >= plan.steps.length && plan.r ? <small> (ש׳ {plan.r})</small> : null}</div>
      <div class="ld-row">
        <span class="ld-d">{d}</span>
        <span class="ld-n">{n}</span>
      </div>
      <div class="ld-steps">
        {plan.steps.slice(0, k).map((s, i) => (
          <div key={i} class="ld-step pop">
            {s.part} ÷ {d} = {s.q}
            {s.rest ? <small> <bdi dir="rtl">(נשאר {s.rest})</bdi></small> : null}
          </div>
        ))}
      </div>
    </button>
  );
}

widgets.register('longDivision', { label: 'חילוק ארוך', component: LongDivision });
