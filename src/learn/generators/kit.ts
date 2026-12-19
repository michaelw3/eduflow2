import type { Figure, Generator, GeneratorContext, Question, Skill } from '../types';
import { seeded, shuffle } from './random';

/**
 * A toolkit for question generators. A generator is a set of "kinds"; each kind draws one question
 * draft from the skill's pack params. The kit handles the rest the same way for every subject:
 * skipping questions seen recently, building answer options from typical mistakes,
 * and counting how many different questions a skill can make (the no-repeat test).
 */
export interface Draft {
  /** Identity of the question; same id = same question. */
  id: string;
  /** Identity of the numbers; other ways of asking with the same numbers are "near copies". */
  near: string;
  expr?: string;
  prompt?: string;
  speech: string;
  answer: string | number;
  /** Typical wrong answers by mistake id; used for options and targeted hints. */
  mistakes?: Record<string, string | number | undefined>;
  /** More wrong options when mistakes don't give three (e.g. other shape names). */
  distractors?: (string | number)[];
  /** Force an answer mode (yes/no, compare, or choice for word answers). */
  mode?: Question['answerMode'];
  vars?: Record<string, number | string>;
  figure?: Figure;
  /** Hint picture (widget id) when it differs from the skill's Learn widget. */
  widget?: string;
}

export type KindFn<P> = (p: P, rand: () => number, skill: Skill) => Draft | null;

export interface KitGenerator<P> {
  kinds: Record<string, KindFn<P>>;
  example: Generator['example'];
  /** Optional extra vars every question of the skill gets (used by hints). */
  common?: (p: P) => Record<string, number | string>;
}

const str = (v: string | number) => (typeof v === 'number' ? fmt(v) : v);

/** Numbers as plain strings without float noise (0.1 + 0.2 -> "0.3"). */
export function fmt(n: number): string {
  if (Number.isInteger(n)) return String(n);
  return String(Math.round(n * 1e6) / 1e6);
}

/** Thousands separators for reading (12,500); answers stay plain. */
export const sep = (n: number) => (Math.abs(n) >= 10000 ? n.toLocaleString('en-US') : String(n));

/** Wrong numeric options near the answer, for when typical mistakes run out. */
export function nearNumbers(ans: number, rand: () => number, step = 1): number[] {
  const out: number[] = [];
  for (let d = 1; out.length < 6 && d < 40; d++) {
    for (const s of rand() < 0.5 ? [1, -1] : [-1, 1]) {
      const v = Math.round((ans + s * d * step) * 1e6) / 1e6;
      if (v >= 0 && v !== ans) out.push(v);
    }
  }
  return out;
}

/** The value of "12", "0.5", "3/4" or "1 3/4"; null for words. Options never share a value. */
export function valueOf(s: string): number | null {
  const m = /^(?:(\d+) )?(\d+)\/(\d+)$/.exec(s);
  if (m) return Number(m[1] ?? 0) + Number(m[2]) / Number(m[3]);
  return /^-?\d+(\.\d+)?$/.test(s) ? Number(s) : null;
}
const sameValue = (a: string, b: string) => {
  const x = valueOf(a), y = valueOf(b);
  return a === b || (x !== null && y !== null && Math.abs(x - y) < 1e-9);
};

export function makeKitGenerator<P>(kit: KitGenerator<P>): Generator {
  const params = (skill: Skill) => skill.params as unknown as P;

  function finish(skill: Skill, kind: string, d: Draft, rand: () => number): Question {
    const answer = str(d.answer);
    const mode: Question['answerMode'] = d.mode ?? (typeof d.answer === 'string' && !/^-?\d+(\.\d+)?$/.test(d.answer) ? 'choice' : skill.answer);
    const mistakeOf: Record<string, string> = {};
    for (const [id, v] of Object.entries(d.mistakes ?? {})) {
      if (v === undefined || (typeof v === 'number' && (v < 0 || !Number.isFinite(v)))) continue;
      const s = str(v);
      if (!sameValue(s, answer) && !(s in mistakeOf)) mistakeOf[s] = id;
    }
    let options: string[] | undefined;
    if (mode === 'choice') {
      const wrong: string[] = [];
      const fits = (s: string) => wrong.length < 3 && !sameValue(s, answer) && !wrong.some((w) => sameValue(w, s));
      for (const s of shuffle(Object.keys(mistakeOf), rand)) if (fits(s)) wrong.push(s);
      for (const v of d.distractors ?? []) {
        const s = str(v);
        if (fits(s)) wrong.push(s);
      }
      if (wrong.length < 3 && /^\d+(\.\d+)?$/.test(answer)) {
        const step = answer.includes('.') ? 10 ** -(answer.split('.')[1].length) : 1;
        for (const v of nearNumbers(Number(answer), rand, step)) {
          const s = fmt(v);
          if (fits(s)) wrong.push(s);
        }
      }
      options = shuffle([answer, ...wrong], rand);
    }
    return {
      key: `${skill.id}|${kind}|${d.id}`,
      numbersKey: d.near,
      skillId: skill.id,
      kind,
      expr: d.expr,
      prompt: d.prompt,
      speech: d.speech,
      answer,
      options,
      mistakeOf,
      answerMode: mode,
      vars: { ...(kit.common?.(params(skill)) ?? {}), ...(d.vars ?? {}), ans: answer },
      figure: d.figure,
      widget: d.widget
    };
  }

  return {
    *enumerate(skill) {
      // Count by sampling: a lower bound on how many different questions the skill can make.
      const rand = seeded(7);
      const p = params(skill);
      const seen = new Set<string>();
      for (const kind of Object.keys(skill.kinds)) {
        const fn = kit.kinds[kind];
        if (!fn) continue;
        for (let i = 0; i < 1500; i++) {
          const d = fn(p, rand, skill);
          if (d && !seen.has(`${kind}|${d.id}`)) {
            seen.add(`${kind}|${d.id}`);
            yield `${skill.id}|${kind}|${d.id}`;
          }
        }
      }
    },
    make(skill, kind, ctx: GeneratorContext) {
      const fn = kit.kinds[kind];
      if (!fn) return null;
      const p = params(skill);
      let near: Question | null = null;
      for (let i = 0; i < 80; i++) {
        const d = fn(p, ctx.rand, skill);
        if (!d) continue;
        const key = `${skill.id}|${kind}|${d.id}`;
        if (ctx.seen(key)) continue;
        const q = finish(skill, kind, d, ctx.rand);
        if (!ctx.nearSeen(q.numbersKey)) return q;
        near ??= q;
      }
      return near;
    },
    example: kit.example
  };
}

/** Picks one item of a list. */
export const pick = <T,>(rand: () => number, list: readonly T[]): T => list[Math.floor(rand() * list.length)];
