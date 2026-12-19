import { useEffect, useMemo, useState } from 'preact/hooks';
import { play } from '@/core/audio/sound';
import { Icon } from '@/ui/icons';
import type { Question } from '../types';
import { ColumnBoard, type CheckMode } from './ColumnBoard';
import { buildPlan, parseExercise, parseStep, type Exercise, type Op, type Plan } from './plan';

interface Props {
  q: Question;
  check: CheckMode;
  onClose: () => void;
  /** The board's answer goes into the question's answer box. */
  onAnswer: (value: string) => void;
  /** Fills gender forms ({g:…|…}) for this child. */
  f: (text: string) => string;
}

/**
 * "לוח פתרון": a board inside the app, so no notebook is needed.
 * An exercise ("8435 − 3932 = ☐") opens in columns; a word problem is built step by step from
 * the story's numbers; anything else lets the child write their own exercise on the board.
 */
export function BoardSheet({ q, check, onClose, onAnswer, f }: Props) {
  const ex = parseExercise(q.expr);
  const steps = String(q.vars.stepList ?? '').split('|').map(parseStep).filter((x): x is NonNullable<typeof x> => !!x);
  const [say, setSayRaw] = useState('');
  const setSay = (t: string) => setSayRaw(f(t));
  const [result, setResult] = useState('');
  const send = () => {
    play('pop');
    onAnswer(result);
    onClose();
  };
  let body;
  if (ex) {
    const plan = buildPlan(ex);
    body = plan ? <ColumnBoard plan={plan} check={check} onSay={setSay} onDone={setResult} f={f} /> : <FreeBoard check={check} onSay={setSay} onDone={setResult} f={f} />;
  } else if (steps.length && q.prompt) {
    body = <WordBoard text={f(q.prompt)} steps={steps} check={check} onSay={setSay} onDone={setResult} f={f} />;
  } else body = <FreeBoard check={check} onSay={setSay} onDone={setResult} f={f} />;
  return (
    <div class="sheet-backdrop board-backdrop">
      <div class="sheet board-sheet" role="dialog" aria-modal="true" aria-label="לוח פתרון">
        <div class="row between">
          <h2 class="title">לוח פתרון</h2>
          <button class="link-btn" onClick={onClose}>
            סגירה
          </button>
        </div>
        <div class="bd-say" aria-live="polite">{say}</div>
        {body}
        {result && (
          <button class="btn block" onClick={send}>
            <Icon name="check" /> להעביר לתשובה ({result})
          </button>
        )}
      </div>
    </div>
  );
}

interface Part {
  f: (text: string) => string;
  check: CheckMode;
  onSay: (t: string) => void;
  onDone: (v: string) => void;
}

const OPS: Op[] = ['+', '−', '×', '÷'];

/** The child writes their own exercise (two numbers and a sign), then solves it in columns. */
function FreeBoard({ check, onSay, onDone, f }: Part) {
  const [a, setA] = useState('');
  const [b, setB] = useState('');
  const [op, setOp] = useState<Op | null>(null);
  const [plan, setPlan] = useState<Plan | null>(null);
  useEffect(() => onSay('כותבים כאן תרגיל: מספר, סימן, ועוד מספר.'), []);
  if (plan) return <ColumnBoard plan={plan} check={check} onSay={onSay} onDone={onDone} f={f} />;
  const typing = op ? 'b' : 'a';
  const key = (d: string) => {
    play('tap');
    const add = (x: string) => (x.length >= 7 || (d === '.' && (x.includes('.') || !x)) ? x : x + d);
    if (typing === 'a') setA(add);
    else setB(add);
  };
  const del = () => (typing === 'a' ? setA((x) => x.slice(0, -1)) : b ? setB((x) => x.slice(0, -1)) : setOp(null));
  const start = () => {
    const p = op && a && b ? buildPlan({ a: String(Number(a)), b: String(Number(b)), op }) : null;
    if (!p) {
      onSay('התרגיל הזה לא מתאים ללוח. אולי המספר הגדול צריך להיות למעלה?');
      return;
    }
    setPlan(p);
  };
  return (
    <div class="board-wrap">
      <div class="bd-free" dir="ltr">
        <span class={typing === 'a' ? 'now' : ''}>{a || '?'}</span>
        <span>{op ?? '○'}</span>
        <span class={typing === 'b' ? 'now' : ''}>{b || '?'}</span>
      </div>
      <div class="bd-ops">
        {OPS.map((o) => (
          <button key={o} class="pad-key" aria-pressed={op === o} disabled={!a} onClick={() => setOp(o)}>
            {o}
          </button>
        ))}
      </div>
      <div class="bd-pad" dir="ltr">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '.'].map((d) => (
          <button key={d} class="pad-key" aria-label={d === '.' ? 'נקודה' : undefined} onClick={() => key(d)}>
            {d}
          </button>
        ))}
        <button class="pad-key del" aria-label="מחיקה" onClick={del}>
          <Icon name="backspace" />
        </button>
      </div>
      <button class="btn block secondary" disabled={!a || !b || !op} onClick={start}>
        פותרים על הלוח
      </button>
    </div>
  );
}

type Step = Exercise & { r: string };

/**
 * Word problems: tap a number in the story, pick a sign, tap the second number. Each step is solved
 * on the board and its result becomes a chip for the next step. In practice a step that doesn't fit
 * the story gets a guiding question; in the quiz any step is allowed.
 */
function WordBoard({ text, steps, check, onSay, onDone, f }: Part & { text: string; steps: Step[] }) {
  const parts = useMemo(() => text.split(/(\d+(?:\.\d+)?)/), [text]);
  const [usedNums, setUsedNums] = useState<number[]>([]);
  const [chips, setChips] = useState<string[]>([]);
  const [pick, setPick] = useState<{ v: string; src: string }[]>([]);
  const [op, setOp] = useState<Op | null>(null);
  const [plan, setPlan] = useState<Plan | null>(null);
  const [done, setDone] = useState<Step[]>([]);
  const [lines, setLines] = useState<string[]>([]);
  useEffect(() => {
    onSay('{g:גע|געי} במספר מהסיפור, {g:בחר|בחרי} סימן, ואז במספר השני. כל שלב נפתר על הלוח.');
  }, []);

  const choose = (v: string, src: string) => {
    if (plan) return;
    play('tap');
    if (!pick.length) setPick([{ v, src }]);
    else if (op && pick.length === 1) tryStep([...pick, { v, src }], op);
    else onSay('עכשיו בוחרים סימן: + − × ÷');
  };
  const same = (x: string, y: string) => Number(x) === Number(y);
  const tryStep = (pk: { v: string; src: string }[], o: Op) => {
    const [x, y] = [pk[0].v, pk[1].v];
    const fits = steps.find((s) => !done.includes(s) && s.op === o && ((same(s.a, x) && same(s.b, y)) || ((o === '+' || o === '×') && same(s.a, y) && same(s.b, x))));
    if (check === 'each' && !fits) {
      const next = steps.find((s) => !done.includes(s));
      onSay(next ? `נחשוב רגע על הסיפור: מה קורה כאן, מוסיפים, מורידים, כופלים או מחלקים? (רמז: ${opWord(next.op)})` : 'כבר יש לנו את כל השלבים.');
      setPick([]);
      setOp(null);
      return;
    }
    const ex: Exercise = { a: x, b: y, op: o };
    const p = buildPlan(ex);
    if (!p) {
      onSay('ככה יוצא פחות מאפס. אולי להחליף את הסדר?');
      setPick([]);
      setOp(null);
      return;
    }
    for (const k of pk) {
      if (k.src.startsWith('n')) setUsedNums((u) => [...u, Number(k.src.slice(1))]);
      if (k.src.startsWith('c')) setChips((c) => c.filter((_, i) => i !== Number(k.src.slice(1))));
    }
    if (fits) setDone((d) => [...d, fits]);
    setPlan(p);
  };
  const stepDone = (v: string) => {
    if (!plan) return;
    const line = `${plan.ex.a} ${plan.ex.op} ${plan.ex.b} = ${v}`;
    setLines((l) => [...l, line]);
    setPlan(null);
    setPick([]);
    setOp(null);
    const all = done.length >= steps.length;
    if (all || check === 'end') {
      if (all) onSay(`זו התשובה: ${v}`);
      onDone(v);
    }
    if (!all) {
      setChips((c) => [...c, v]);
      onSay('יפה! עכשיו השלב הבא: אפשר להשתמש בתוצאה.');
    }
  };

  let n = -1;
  return (
    <div class="board-wrap">
      <div class="bd-story">
        {parts.map((t, i) => {
          if (!/^\d/.test(t)) return <span key={i}>{t}</span>;
          n++;
          const idx = n;
          const used = usedNums.includes(idx) || pick.some((p) => p.src === `n${idx}`);
          return (
            <button key={i} class={`bd-num${used ? ' used' : ''}`} disabled={usedNums.includes(idx) || !!plan} onClick={() => choose(t, `n${idx}`)}>
              {t}
            </button>
          );
        })}
      </div>
      {!!chips.length && (
        <div class="bd-chips">
          {chips.map((c, i) => (
            <button key={i} class="bd-num chip-res" disabled={!!plan} onClick={() => choose(c, `c${i}`)}>
              {c}
            </button>
          ))}
        </div>
      )}
      {lines.map((l, i) => (
        <div key={i} class="bd-done-line" dir="ltr">
          {l}
        </div>
      ))}
      {plan ? (
        <ColumnBoard key={lines.length} plan={plan} check={check} onSay={onSay} onDone={stepDone} f={f} />
      ) : (
        <>
          <div class="bd-free" dir="ltr">
            <span>{pick[0]?.v ?? '?'}</span>
            <span>{op ?? '○'}</span>
            <span>{pick[1]?.v ?? '?'}</span>
          </div>
          <div class="bd-ops">
            {OPS.map((o) => (
              <button
                key={o}
                class="pad-key"
                aria-pressed={op === o}
                disabled={pick.length !== 1}
                onClick={() => {
                  play('tap');
                  setOp(o);
                }}
              >
                {o}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

const opWord = (o: Op) => (o === '+' ? 'מוסיפים' : o === '−' ? 'מורידים' : o === '×' ? 'כופלים' : 'מחלקים');
