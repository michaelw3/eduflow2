import { num, useActions, widgets, type WidgetProps } from './registry';

/**
 * Rows of dots. Multiplication: each action adds a row of b, counting a, 2a, 3a...
 * Division: all the dots are there; each action circles one group of a.
 * Leftover dots (a remainder) stay outside the groups.
 */
function ArrayGrid(props: WidgetProps) {
  const a = num(props.vars, 'a');
  const b = num(props.vars, 'b');
  const div = props.vars.op === '÷';
  const r = num(props.vars, 'r');
  // Multiplication: a rows of b. Division: b groups (rows) of a, plus r left over.
  const rows = div ? b : a;
  const cols = div ? a : b;
  // Round tens and hundreds (9 × 700) are drawn as tiles of 10 or 100, so a row never has more than 12 things.
  let unit = 1;
  while (cols / unit > 12 && cols % (unit * 10) === 0) unit *= 10;
  const shown = cols / unit;
  const { n, act, show } = useActions(rows, null, props, (k) => (div ? k : k * cols));
  return (
    <button class="w-array" onClick={act} disabled={show} dir="ltr" aria-label={div ? 'לסמן קבוצה' : 'להוסיף שורה'}>
      <div class={`grid${unit > 1 ? ' tiles' : ''}`} style={{ '--cols': shown }}>
        {Array.from({ length: rows }, (_, i) => (
          <div key={i} class={`row-g${i < n ? ' on' : ''}${div && i < n ? ' grouped' : ''}`}>
            {Array.from({ length: shown }, (_, j) => (
              <span key={j} class={`dot ${div ? 'on' : i < n ? 'added' : 'empty'}`}>{unit > 1 ? unit : null}</span>
            ))}
            {i < n && <b class="row-count">{div ? i + 1 : (i + 1) * cols}</b>}
          </div>
        ))}
      </div>
      {div && r > 0 && (
        <div class="leftover">
          {Array.from({ length: r }, (_, i) => (
            <span key={i} class="dot left" />
          ))}
        </div>
      )}
    </button>
  );
}

widgets.register('arrayGrid', { label: 'שורות ועמודות', component: ArrayGrid });
