import { useEffect, useMemo, useState } from 'preact/hooks';
import { play } from '@/core/audio/sound';
import { speak } from '@/core/audio/voice';
import { Icon } from '@/ui/icons';
import type { Plan } from './plan';

export type CheckMode = 'each' | 'end';

interface Props {
  plan: Plan;
  check: CheckMode;
  /** Called with the companion's line for the current box. */
  onSay: (text: string) => void;
  /** Fills gender forms ({g:…|…}) for this child. */
  f: (text: string) => string;
  /** Called once every box is filled, with the number the board shows. */
  onDone: (value: string) => void;
}

/** Index of the next box to fill on a line, right to left, starting left of `from`. */
function nextCol(digits: string[], given: boolean[], filled: string[], from: number): number {
  for (let i = from; i >= 0; i--) if (digits[i] !== '' && !given[i] && filled[i] === '') return i;
  return -1;
}

/**
 * Numbers one under the other; the child fills the answer right to left on the pad below.
 * Subtraction: when a column needs it, the child taps the digit to borrow from.
 * In "each" mode a wrong digit is not written and the companion explains the column;
 * in "end" mode any digit is written and only the final answer is checked.
 */
export function ColumnBoard({ plan, check, onSay, onDone, f }: Props) {
  const W = plan.width;
  const [li, setLi] = useState(0);
  const [filled, setFilled] = useState<string[][]>(() => plan.lines.map((l) => l.digits.map((d, i) => (l.given[i] ? d : ''))));
  const [col, setCol] = useState(() => nextCol(plan.lines[0].digits, plan.lines[0].given, plan.lines[0].digits.map(() => ''), W - 1));
  const [top, setTop] = useState(() => plan.top.map((d) => (d === '' ? null : Number(d))));
  const [struck, setStruck] = useState<boolean[]>(() => plan.top.map(() => false));
  const [plus10, setPlus10] = useState<boolean[]>(() => plan.top.map(() => false));
  const [bad, setBad] = useState(-1);
  const [done, setDone] = useState(false);

  const line = plan.lines[li];
  const needBorrow = !!plan.borrow && col >= 0 && plan.borrow.needs[col] && !plus10[col];
  const lender = needBorrow ? plan.borrow!.from[col] : -1;

  const say = (t: string) => {
    const x = f(t);
    onSay(x);
    void speak(x);
  };
  const hintNow = () => {
    if (col < 0) return '';
    if (check === 'end') return 'כותבים את התשובה ספרה אחרי ספרה, מימין לשמאל.';
    if (needBorrow) return `${top[col]} קטן מ-${plan.bottom[col] || 0}. צריך להשאיל: {g:גע|געי} בספרה המסומנת משמאל.`;
    return line.hint[col] ?? 'כמה יוצא?';
  };
  useEffect(() => {
    if (done) return;
    if (check === 'end') onSay(f(hintNow()));
    else say(hintNow());
  }, [li, col, needBorrow]);

  const value = useMemo(() => {
    const last = filled[filled.length - 1].join('');
    if (!last) return '';
    const p = plan.kind === 'mul' ? (plan.pointNote ? Number(/\d+/.exec(plan.pointNote)![0]) : 0) : plan.point;
    let t = last.replace(/^0+(?=\d)/, '');
    if (p > 0) {
      t = t.padStart(p + 1, '0');
      t = `${t.slice(0, -p)}.${t.slice(-p)}`.replace(/0+$/, '').replace(/\.$/, '');
    }
    return t;
  }, [filled]);

  const advance = (rows: string[][]) => {
    let l = li;
    let c = nextCol(plan.lines[l].digits, plan.lines[l].given, rows[l], W - 1);
    while (c < 0 && l < plan.lines.length - 1) {
      l++;
      c = nextCol(plan.lines[l].digits, plan.lines[l].given, rows[l], W - 1);
    }
    setLi(l);
    setCol(c);
    if (c < 0) {
      setDone(true);
      play('happy');
      const v = composed(rows);
      say(plan.pointNote ? plan.pointNote : 'מצוין! סיימנו את הלוח.');
      onDone(v);
    }
  };
  const composed = (rows: string[][]) => {
    const last = rows[rows.length - 1].join('').replace(/^0+(?=\d)/, '');
    const p = plan.kind === 'mul' ? (plan.pointNote ? Number(/\d+/.exec(plan.pointNote)![0]) : 0) : plan.point;
    if (!p) return last;
    const t = last.padStart(p + 1, '0');
    return `${t.slice(0, -p)}.${t.slice(-p)}`.replace(/0+$/, '').replace(/\.$/, '');
  };

  const press = (d: string) => {
    if (done || col < 0) return;
    if (needBorrow && check === 'each') {
      play('soft');
      say('קודם משאילים: {g:גע|געי} בספרה המסומנת משמאל.');
      return;
    }
    if (check === 'each' && d !== line.digits[col]) {
      play('soft');
      setBad(col);
      setTimeout(() => setBad(-1), 500);
      say(`כמעט! ${line.hint[col] ?? ''}`);
      return;
    }
    play('tap');
    const rows = filled.map((r) => [...r]);
    rows[li][col] = d;
    setFilled(rows);
    advance(rows);
  };

  const undo = () => {
    if (done) return;
    // The last box written on this line (left of nothing) is the one right of the current column.
    const rows = filled.map((r) => [...r]);
    for (let i = (col < 0 ? -1 : col) + 1; i < W; i++) {
      if (rows[li][i] !== '' && !line.given[i]) {
        rows[li][i] = '';
        setFilled(rows);
        setCol(i);
        play('tap');
        return;
      }
    }
  };

  const doBorrow = (j: number) => {
    if (col < 0 || !plan.borrow?.needs[col] || plus10[col]) return;
    play('pop');
    const t = [...top], s = [...struck];
    t[j] = (t[j] ?? 0) - 1;
    s[j] = true;
    for (let k = j + 1; k < col; k++) {
      t[k] = 9;
      s[k] = true;
    }
    const p = [...plus10];
    p[col] = true;
    setTop(t);
    setStruck(s);
    setPlus10(p);
  };

  const showCarry = (i: number) => check === 'each' && line.carryFor[i] !== null && i + 1 < W && filled[li][i + 1] !== '' && !line.given[i + 1];
  const pointAfter = plan.point > 0 ? W - plan.point - 1 : -1;
  const sign = plan.ex.op;

  const cell = (content: string | number | null, cls: string, i: number, extra?: preact.JSX.Element | null, onClick?: () => void) => (
    <span key={i} class={`bd-cell ${cls}${i === col && !done ? ' now' : ''}${i === pointAfter ? ' pt' : ''}`} onClick={onClick} role={onClick ? 'button' : undefined} aria-label={onClick ? 'להשאיל' : undefined}>
      {extra}
      {content ?? ''}
    </span>
  );

  return (
    <div class="board-wrap">
      <div class="board" dir="ltr" style={{ '--w': W }}>
        {plan.kind !== 'line' && (
          <>
            <div class="bd-row small">
              <span class="bd-sign" />
              {plan.top.map((_, i) => cell(struck[i] ? top[i] : showCarry(i) ? line.carryFor[i] : '', 'tiny', i))}
            </div>
            <div class="bd-row">
              <span class="bd-sign" />
              {plan.top.map((d, i) =>
                cell(
                  d,
                  `digit${struck[i] ? ' struck' : ''}${i === lender && check === 'each' ? ' lend' : ''}`,
                  i,
                  plus10[i] ? <i class="bd-ten">1</i> : null,
                  i === lender || (check === 'end' && plan.borrow?.needs[col] && !plus10[col] && i === plan.borrow.from[col]) ? () => doBorrow(i) : undefined
                )
              )}
            </div>
            <div class="bd-row">
              <span class="bd-sign">{sign}</span>
              {plan.bottom.map((d, i) => cell(d, 'digit', i))}
            </div>
            <div class="bd-line" />
          </>
        )}
        {plan.kind === 'line' && (
          <div class="bd-row ex">
            {plan.ex.a} {plan.ex.op} {plan.ex.b} =
          </div>
        )}
        {plan.lines.map((l, r) => (
          <div key={r} class={`bd-row ans${r === li && !done ? ' on' : ''}`}>
            {plan.kind !== 'line' && <span class="bd-sign">{r > 0 && r === plan.lines.length - 1 && plan.kind === 'mul' ? '+' : ''}</span>}
            {l.digits.map((d, i) =>
              d === '' ? (
                cell('', 'empty', i)
              ) : l.given[i] ? (
                cell(d, 'given', i)
              ) : (
                <span key={i} class={`bd-cell box${r === li && i === col && !done ? ' now' : ''}${filled[r][i] !== '' ? ' ok' : ''}${r === li && i === bad ? ' bad' : ''}${i === pointAfter ? ' pt' : ''}`}>
                  {filled[r][i]}
                </span>
              )
            )}
            {r === plan.lines.length - 2 && plan.kind === 'mul' && <span class="bd-sign" />}
          </div>
        ))}
      </div>
      {done ? (
        <div class="bd-result" dir="ltr">{value}</div>
      ) : (
        <div class="bd-pad" dir="ltr">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'].map((d) => (
            <button key={d} class="pad-key" onClick={() => press(d)}>
              {d}
            </button>
          ))}
          <button class="pad-key del" aria-label="מחיקה" onClick={undo}>
            <Icon name="backspace" />
          </button>
        </div>
      )}
    </div>
  );
}
