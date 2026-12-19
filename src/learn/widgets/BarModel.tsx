import { useActions, widgets, type WidgetProps } from './registry';

const COLORS = ['#7B61FF', '#FF8A3D', '#3CC4A8', '#5B7CFA'];

/** One solving step drawn as a bar model: "12 + 5 = 17", "17 − 5 = 12", "4 × 6 = 24", "24 ÷ 4 = 6". */
function StepBar({ step, on }: { step: string; on: boolean }) {
  const m = /^(\d+(?:\.\d+)?) ([+−×÷]) (\d+(?:\.\d+)?) = (\d+(?:\.\d+)?)$/.exec(step);
  if (!m) {
    // "101 ÷ 3 (מעגלים למעלה) = 34": the Hebrew note goes on its own line so the maths stays left to right.
    const note = /\s*\(([^()]*[\u0590-\u05FF][^()]*)\)/.exec(step);
    return (
      <div class={`bm-row${on ? ' on' : ''}`}>
        <span class="bm-text">{note ? step.replace(note[0], '') : step}</span>
        {note && <span class="bm-note" dir="rtl">{note[1]}</span>}
      </div>
    );
  }
  const a = Number(m[1]), op = m[2], b = Number(m[3]), r = Number(m[4]);
  let parts: { w: number; label: string; color: string; gone?: boolean }[] = [];
  if (op === '+') parts = [{ w: a, label: String(a), color: COLORS[0] }, { w: b, label: String(b), color: COLORS[1] }];
  else if (op === '−') parts = [{ w: r, label: String(r), color: COLORS[0] }, { w: b, label: String(b), color: COLORS[1], gone: true }];
  else if (op === '×') parts = Array.from({ length: Math.min(b, 12) }, (_, i) => ({ w: a, label: String(a), color: COLORS[i % 2 ? 2 : 0] }));
  else parts = Array.from({ length: Math.min(b, 12) }, (_, i) => ({ w: r, label: i === 0 ? String(r) : '', color: COLORS[i % 2 ? 2 : 0] }));
  const total = parts.reduce((s, x) => s + x.w, 0) || 1;
  return (
    <div class={`bm-row${on ? ' on' : ''}`}>
      <div class="bm-bar">
        {parts.map((x, i) => (
          <span key={i} class={`bm-part${x.gone ? ' gone' : ''}`} style={{ flexGrow: x.w / total, background: x.gone ? 'transparent' : x.color, borderColor: x.color }}>
            {x.label}
          </span>
        ))}
      </div>
      <span class="bm-text">{step}</span>
    </div>
  );
}

/** Word problems: each solving step appears as its own bar model, one per action. */
function BarModel(props: WidgetProps) {
  const steps = String(props.vars.stepList ?? '').split('|').filter(Boolean);
  const { n, act, show } = useActions(steps.length, null, props);
  return (
    <button class="w-barmodel" onClick={act} disabled={show} dir="ltr" aria-label="לפתור עוד שלב">
      {steps.map((s, i) => (i < Math.max(n, 0) ? <StepBar key={i} step={s} on /> : <div key={i} class="bm-row ghost"><span class="bm-text">?</span></div>))}
    </button>
  );
}

widgets.register('barModel', { label: 'פסים לפתרון', component: BarModel });
