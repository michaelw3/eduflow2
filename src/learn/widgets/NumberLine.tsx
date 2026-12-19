import { num, useActions, widgets, type WidgetProps } from './registry';

/** A number line with a hopping marker: one hop per action, backwards for subtraction. */
function NumberLine(props: WidgetProps) {
  const a = num(props.vars, 'a');
  const b = num(props.vars, 'b');
  const add = props.vars.op !== '-';
  const dir = add ? 1 : -1;
  const ans = a + dir * b;
  const toTen = add ? (10 - (a % 10)) % 10 : a % 10;
  const crossing = toTen > 0 && toTen < b;
  const { n, act, show } = useActions(b, crossing ? toTen : null, props, (k) => a + dir * k);
  const lo = Math.max(0, Math.min(a, ans) - 1);
  const hi = Math.max(a, ans) + 1;
  const count = hi - lo;
  const W = 320;
  const pad = 14;
  const x = (v: number) => pad + ((v - lo) / count) * (W - pad * 2);
  const pos = a + dir * n;
  const hops = Array.from({ length: n }, (_, i) => a + dir * i);
  return (
    <button class="w-numberline" onClick={act} disabled={show} aria-label="לקפוץ על הציר">
      <svg viewBox={`0 0 ${W} 96`} width="100%" dir="ltr" aria-hidden="true">
        <line x1={pad} y1="64" x2={W - pad} y2="64" stroke="#B9AEF5" stroke-width="3" stroke-linecap="round" />
        {Array.from({ length: count + 1 }, (_, i) => {
          const v = lo + i;
          const ten = v % 10 === 0;
          return (
            <g key={v}>
              <line x1={x(v)} y1={ten ? 54 : 58} x2={x(v)} y2={ten ? 74 : 70} stroke={ten ? '#5B3FD9' : '#8C84B8'} stroke-width={ten ? 3 : 2} />
              <text x={x(v)} y="92" text-anchor="middle" font-size={count > 14 ? 10 : 13} font-weight={v === pos || ten ? 800 : 500} fill={v === pos ? '#5B3FD9' : '#5A6080'}>
                {v}
              </text>
            </g>
          );
        })}
        {hops.map((from) => {
          const to = from + dir;
          const mx = (x(from) + x(to)) / 2;
          return <path key={from} d={`M${x(from)} 60 Q${mx} 30 ${x(to)} 60`} fill="none" stroke="#FF8A3D" stroke-width="2.5" />;
        })}
        <circle cx={x(a)} cy="64" r="6" fill="#5B3FD9" />
        <circle class="hop" cx={x(pos)} cy="48" r="11" fill="#3CC4A8" stroke="#fff" stroke-width="3" />
      </svg>
    </button>
  );
}

widgets.register('numberLine', { label: 'ציר המספרים', component: NumberLine });
