import { Icon } from '@/ui/icons';
import { play } from '@/core/audio/sound';
import type { Question } from '../types';
import { MathText, isWords } from './MathText';
import { isRight } from '../engine/session';

interface Props {
  q: Question;
  picked: string[];
  resolved: boolean;
  result?: 'right' | 'wrong' | 'solution';
  typed: string;
  setTyped: (v: string) => void;
  onAnswer: (v: string) => void;
}

/** Answer controls by answer mode. Wrong picks turn soft orange (never red) and can't be picked again. */
export function Answers(p: Props) {
  const { q } = p;
  if (q.answerMode === 'pad') return <Pad {...p} />;
  const opts: { value: string; label: string; aria?: string; note?: string }[] =
    q.answerMode === 'yesno'
      ? [
          { value: 'yes', label: 'נכון' },
          { value: 'no', label: 'לא נכון' }
        ]
      : q.answerMode === 'compare'
        ? [
            { value: '<', label: '<', aria: 'קטן מ', note: 'קטן מ־' },
            { value: '=', label: '=', aria: 'שווה ל', note: 'שווה ל־' },
            { value: '>', label: '>', aria: 'גדול מ', note: 'גדול מ־' }
          ]
        : (q.options ?? []).map((o) => ({ value: o, label: o }));
  const words = q.answerMode === 'choice' && opts.some((o) => isWords(o.label));
  const cls = q.answerMode === 'compare' ? 'answers three' : q.answerMode === 'yesno' ? 'answers two' : words ? 'answers words' : 'answers';
  return (
    <div class={cls} dir={(q.answerMode === 'compare' || q.answerMode === 'choice') && !words ? 'ltr' : 'rtl'}>
      {opts.map((o) => {
        const isPicked = p.picked.includes(o.value);
        const right = o.value === q.answer;
        const state = (isPicked || (p.resolved && p.result === 'solution')) && right ? 'right' : isPicked ? 'wrong' : p.resolved ? 'faded' : '';
        return (
          <button key={o.value} class={`answer ${state}`} aria-label={o.aria} disabled={p.resolved || isPicked} onClick={() => p.onAnswer(o.value)}>
            <MathText text={o.label} />
            {o.note && <small class="answer-note" dir="rtl">{o.note}</small>}
          </button>
        );
      })}
    </div>
  );
}

function Pad(p: Props) {
  const max = Math.max(p.q.answer.length + 1, 3);
  const press = (k: string) => {
    if (p.resolved) return;
    play('tap');
    if (k === 'del') p.setTyped(p.typed.slice(0, -1));
    else if (k === 'ok') {
      if (p.typed) {
        p.onAnswer(p.typed);
        if (!isRight(p.q, p.typed)) p.setTyped('');
      }
    } else if (k === '.' && p.typed.includes('.')) return;
    else if (p.typed.length < max) p.setTyped(p.typed + k);
  };
  const decimal = p.q.answer.includes('.');
  const keys = decimal ? ['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', 'del', 'ok'] : ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'del', '0', 'ok'];
  return (
    <div class={`pad${p.result === 'wrong' && !p.typed ? ' shake' : ''}`} dir="ltr">
      {keys.map((k) => (
        <button
          key={k}
          class={`pad-key${k === 'ok' ? ' ok' : k === 'del' ? ' del' : ''}${k === 'ok' && decimal ? ' wide' : ''}`}
          disabled={p.resolved || (k === 'ok' && !p.typed)}
          aria-label={k === 'del' ? 'מחיקה' : k === 'ok' ? 'בדיקה' : k === '.' ? 'נקודה' : k}
          onClick={() => press(k)}
        >
          {k === 'del' ? <Icon name="backspace" /> : k === 'ok' ? <Icon name="check" size={28} /> : k}
        </button>
      ))}
    </div>
  );
}
