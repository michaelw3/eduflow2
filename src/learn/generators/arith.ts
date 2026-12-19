import type { Generator, GeneratorContext, Question, Skill } from '../types';
import { generators } from './registry';
import { randInt, seeded, shuffle } from './random';

/**
 * Addition and subtraction questions, asked in several ways:
 *  result   "8 + 5 = ☐"
 *  missing  "8 + ☐ = 13"
 *  word     a short story with the same numbers
 *  truefalse "8 + 5 = 12 ?" (yes / no)
 *  compare  "8 + 5 ☐ 12" (< = >)
 * Number ranges and the rule (crossing ten, carrying, borrowing...) come from the skill's pack params.
 */

export interface ArithParams {
  op: '+' | '-';
  a: [number, number];
  b: [number, number];
  /** Largest allowed result (addition) and smallest (subtraction). */
  maxResult?: number;
  minResult?: number;
  rule?: Rule;
  stories?: { templates: string[]; things: string[] };
}

type Rule = 'any' | 'noCross' | 'cross' | 'noCarry' | 'carry' | 'noBorrow' | 'borrow' | 'tens' | 'hundreds';

const digits = (n: number) => String(n).split('').reverse().map(Number);

/** Does adding a and b carry in any column? */
export function carries(a: number, b: number): boolean {
  const da = digits(a);
  const db = digits(b);
  let carry = 0;
  for (let i = 0; i < Math.max(da.length, db.length); i++) {
    const s = (da[i] ?? 0) + (db[i] ?? 0) + carry;
    carry = s >= 10 ? 1 : 0;
    if (carry) return true;
  }
  return false;
}

/** Does a - b need borrowing in any column? */
export function borrows(a: number, b: number): boolean {
  const da = digits(a);
  const db = digits(b);
  for (let i = 0; i < db.length; i++) if ((da[i] ?? 0) < db[i]) return true;
  return false;
}

export function validPair(p: ArithParams, a: number, b: number): boolean {
  const r = p.op === '+' ? a + b : a - b;
  if (r < (p.minResult ?? 0)) return false;
  if (p.maxResult !== undefined && r > p.maxResult) return false;
  switch (p.rule ?? 'any') {
    case 'noCross':
      return p.op === '+' ? (a % 10) + (b % 10) < 10 : a % 10 >= b % 10;
    case 'cross':
      return p.op === '+' ? (a % 10) + (b % 10) >= 10 && a % 10 !== 0 && b % 10 !== 0 : a % 10 < b % 10;
    case 'noCarry':
      return p.op === '+' ? !carries(a, b) : !borrows(a, b);
    case 'carry':
      return carries(a, b);
    case 'noBorrow':
      return !borrows(a, b);
    case 'borrow':
      return borrows(a, b);
    case 'tens':
      return a % 10 === 0 && b % 10 === 0;
    case 'hundreds':
      return a % 100 === 0 && b % 100 === 0;
    default:
      return true;
  }
}

const params = (skill: Skill) => skill.params as unknown as ArithParams;
const sym = (op: string) => (op === '+' ? '+' : '−');
const word = (op: string) => (op === '+' ? 'ועוד' : 'פחות');

/** Values the hints and Learn widgets use for a pair. */
export function arithVars(op: '+' | '-', a: number, b: number): Record<string, number> {
  const ans = op === '+' ? a + b : a - b;
  const v: Record<string, number> = { a, b, ans, big: Math.max(a, b), small: Math.min(a, b) };
  if (op === '+') {
    v.toTen = (10 - (a % 10)) % 10;
    v.rest = b - v.toTen;
    v.nextTen = a + v.toTen;
  } else {
    v.toTen = a % 10;
    v.rest = b - v.toTen;
    v.nextTen = a - v.toTen;
  }
  v.aTens = Math.floor(a / 10) * 10;
  v.aOnes = a % 10;
  v.bTens = Math.floor(b / 10) * 10;
  v.bOnes = b % 10;
  v.aTensCount = Math.floor(a / 10);
  v.bTensCount = Math.floor(b / 10);
  return v;
}

function pickPair(p: ArithParams, rand: () => number): [number, number] | null {
  for (let i = 0; i < 400; i++) {
    let a = randInt(rand, p.a[0], p.a[1]);
    let b = randInt(rand, p.b[0], p.b[1]);
    if (p.rule === 'tens') {
      a = Math.round(a / 10) * 10;
      b = Math.round(b / 10) * 10;
    }
    if (p.rule === 'hundreds') {
      a = Math.round(a / 100) * 100;
      b = Math.round(b / 100) * 100;
    }
    if (validPair(p, a, b)) return [a, b];
  }
  return null;
}

/** Wrong answers a child typically gives, by mistake id. */
export function mistakesFor(op: '+' | '-', a: number, b: number): Record<string, number> {
  const ans = op === '+' ? a + b : a - b;
  const m: Record<string, number> = {};
  const add = (id: string, v: number) => {
    if (v >= 0 && v !== ans && !Object.values(m).includes(v)) m[id] = v;
  };
  if (op === '+') {
    // Adding digit by digit and forgetting the carry.
    const da = digits(a);
    const db = digits(b);
    let noCarry = 0;
    for (let i = 0; i < Math.max(da.length, db.length); i++) noCarry += (((da[i] ?? 0) + (db[i] ?? 0)) % 10) * 10 ** i;
    add('noCarry', noCarry);
    add('wrongOp', a - b);
  } else {
    // Subtracting the smaller digit from the bigger one in every column.
    const da = digits(a);
    const db = digits(b);
    let swap = 0;
    for (let i = 0; i < da.length; i++) swap += Math.abs((da[i] ?? 0) - (db[i] ?? 0)) * 10 ** i;
    add('borrowSwap', swap);
    add('wrongOp', a + b);
  }
  add('offByOne', ans + 1);
  add('offByOneDown', ans - 1);
  if (ans >= 20) {
    add('offByTen', ans + 10);
    add('offByTenDown', ans - 10);
  }
  return m;
}

function options(ans: number, mistakes: Record<string, number>, rand: () => number): { options: string[]; mistakeOf: Record<string, string> } {
  const chosen = shuffle(Object.entries(mistakes), rand)
    .sort(([x], [y]) => (x.startsWith('offBy') ? 1 : 0) - (y.startsWith('offBy') ? 1 : 0))
    .slice(0, 3);
  const values = new Set(chosen.map(([, v]) => v));
  let spread = 2;
  while (values.size < 3) {
    const v = ans + (rand() < 0.5 ? -spread : spread);
    if (v >= 0 && v !== ans) values.add(v);
    spread++;
  }
  const mistakeOf: Record<string, string> = {};
  for (const [id, v] of chosen) mistakeOf[String(v)] = id;
  return { options: shuffle([ans, ...values].slice(0, 4).map(String), rand), mistakeOf };
}

function build(skill: Skill, kind: string, a: number, b: number, rand: () => number, storyPick?: { t: number; s: number }): Question | null {
  const p = params(skill);
  const ans = p.op === '+' ? a + b : a - b;
  const vars: Record<string, number | string> = { ...arithVars(p.op, a, b), sign: word(p.op), op: p.op };
  const numbersKey = p.op === '+' ? `+${Math.min(a, b)},${Math.max(a, b)}` : `-${a},${b}`;
  const mistakes = mistakesFor(p.op, a, b);
  const base = { skillId: skill.id, kind, numbersKey, vars };
  const s = sym(p.op);
  const w = word(p.op);

  switch (kind) {
    case 'result': {
      const o = options(ans, mistakes, rand);
      return {
        ...base,
        key: `${skill.id}|result|${a},${b}`,
        expr: `${a} ${s} ${b} = ☐`,
        speech: `${a} ${w} ${b}, שווה כמה?`,
        answer: String(ans),
        answerMode: skill.answer,
        options: skill.answer === 'choice' ? o.options : undefined,
        mistakeOf: invert(mistakes)
      };
    }
    case 'missing': {
      // Hide the second number: a + ☐ = ans  /  a − ☐ = ans
      const o = options(b, missingMistakes(p.op, a, b, ans), rand);
      return {
        ...base,
        key: `${skill.id}|missing|${a},${b}`,
        expr: `${a} ${s} ☐ = ${ans}`,
        speech: `${a} ${w} כמה, שווה ${ans}?`,
        answer: String(b),
        answerMode: skill.answer,
        options: skill.answer === 'choice' ? o.options : undefined,
        mistakeOf: invert(missingMistakes(p.op, a, b, ans))
      };
    }
    case 'word': {
      const stories = p.stories;
      if (!stories || !stories.templates.length || !stories.things.length) return null;
      // Stories read badly with 0 or 1 ("1 קוביות"), so they use 2 and up.
      if (!storyFits(a, b)) return null;
      const t = storyPick?.t ?? Math.floor(rand() * stories.templates.length);
      const si = storyPick?.s ?? Math.floor(rand() * stories.things.length);
      const text = stories.templates[t].replace(/\{a\}/g, String(a)).replace(/\{b\}/g, String(b)).replace(/\{thing\}/g, stories.things[si]);
      const o = options(ans, mistakes, rand);
      return {
        ...base,
        key: `${skill.id}|word|${a},${b}|${t},${si}`,
        prompt: text,
        speech: text,
        answer: String(ans),
        answerMode: skill.answer,
        options: skill.answer === 'choice' ? o.options : undefined,
        mistakeOf: invert(mistakes)
      };
    }
    case 'truefalse': {
      const wrongs = Object.values(mistakes);
      const showRight = rand() < 0.5 || wrongs.length === 0;
      const shown = showRight ? ans : wrongs[Math.floor(rand() * wrongs.length)];
      return {
        ...base,
        key: `${skill.id}|truefalse|${a},${b},${shown}`,
        expr: `${a} ${s} ${b} = ${shown}`,
        prompt: 'נכון או לא נכון?',
        speech: `האם ${a} ${w} ${b} שווה ${shown}?`,
        answer: showRight ? 'yes' : 'no',
        answerMode: 'yesno',
        mistakeOf: {},
        vars: { ...vars, shown }
      };
    }
    case 'compare': {
      const deltas = [-2, -1, 0, 1, 2].filter((d) => ans + d >= 0);
      const c = ans + deltas[Math.floor(rand() * deltas.length)];
      const answer = ans < c ? '<' : ans > c ? '>' : '=';
      return {
        ...base,
        key: `${skill.id}|compare|${a},${b},${c}`,
        expr: `${a} ${s} ${b} ☐ ${c}`,
        prompt: 'קטן, גדול או שווה?',
        speech: `${a} ${w} ${b}. קטן, גדול או שווה ל-${c}?`,
        answer,
        answerMode: 'compare',
        mistakeOf: {},
        vars: { ...vars, c }
      };
    }
    default:
      return null;
  }
}

function missingMistakes(op: '+' | '-', a: number, b: number, ans: number): Record<string, number> {
  const m: Record<string, number> = {};
  const add = (id: string, v: number) => {
    if (v >= 0 && v !== b && !Object.values(m).includes(v)) m[id] = v;
  };
  add('usedTotal', ans);
  add('addedInstead', op === '+' ? a + ans : a + ans);
  add('offByOne', b + 1);
  add('offByOneDown', b - 1);
  return m;
}

const storyFits = (a: number, b: number) => a >= 2 && b >= 2;

const invert = (m: Record<string, number>) => Object.fromEntries(Object.entries(m).map(([id, v]) => [String(v), id]));

/** Every valid number pair for a skill (sampled when the range is huge). */
export function pairs(p: ArithParams, cap = 6000): [number, number][] {
  const out: [number, number][] = [];
  const span = (p.a[1] - p.a[0] + 1) * (p.b[1] - p.b[0] + 1);
  if (span <= 250_000) {
    for (let a = p.a[0]; a <= p.a[1]; a++) for (let b = p.b[0]; b <= p.b[1]; b++) if (validPair(p, a, b)) out.push([a, b]);
    return out;
  }
  const rand = seeded(42);
  const seen = new Set<string>();
  for (let i = 0; i < cap * 20 && out.length < cap; i++) {
    const pr = pickPair(p, rand);
    if (pr && !seen.has(pr.join())) {
      seen.add(pr.join());
      out.push(pr);
    }
  }
  return out;
}

export const arith: Generator = {
  *enumerate(skill) {
    const p = params(skill);
    const prs = pairs(p);
    for (const kind of Object.keys(skill.kinds)) {
      for (const [a, b] of prs) {
        if (kind === 'word') {
          const st = p.stories;
          if (!st || !storyFits(a, b)) continue;
          for (let t = 0; t < st.templates.length; t++) for (let s = 0; s < st.things.length; s++) yield `${skill.id}|word|${a},${b}|${t},${s}`;
        } else if (kind === 'truefalse') {
          const ans = p.op === '+' ? a + b : a - b;
          yield `${skill.id}|truefalse|${a},${b},${ans}`;
          for (const v of Object.values(mistakesFor(p.op, a, b))) yield `${skill.id}|truefalse|${a},${b},${v}`;
        } else if (kind === 'compare') {
          const ans = p.op === '+' ? a + b : a - b;
          for (const d of [-2, -1, 0, 1, 2]) if (ans + d >= 0) yield `${skill.id}|compare|${a},${b},${ans + d}`;
        } else yield `${skill.id}|${kind}|${a},${b}`;
      }
    }
  },

  example(skill, ex) {
    const p = params(skill);
    const a = ex.a ?? 0;
    const b = ex.b ?? 0;
    return {
      vars: { ...arithVars(p.op, a, b), sign: word(p.op), op: p.op },
      expr: `${a} ${sym(p.op)} ${b} = ☐`,
      speech: `${a} ${word(p.op)} ${b}`
    };
  },

  make(skill, kind, ctx: GeneratorContext) {
    const p = params(skill);
    let near: Question | null = null;
    for (let i = 0; i < 80; i++) {
      const pr = pickPair(p, ctx.rand);
      if (!pr) return null;
      const q = build(skill, kind, pr[0], pr[1], ctx.rand);
      if (!q) continue;
      if (ctx.seen(q.key)) continue;
      if (!ctx.nearSeen(q.numbersKey)) return q;
      near ??= q;
    }
    // Every question of this kind was shown recently: let the engine try another kind.
    return near;
  }
};

generators.register('arith', arith);
