import { generators } from './registry';
import { randInt } from './random';
import { makeKitGenerator, pick, sep, type Draft } from './kit';

/**
 * Multiplication and division, asked several ways:
 *  result "6 × 7 = ☐" / "42 ÷ 6 = ☐", missing "6 × ☐ = 42", word (a story), truefalse,
 *  rem "45 ÷ 7 = 6 (ש׳ ☐)" for division with a remainder, order "3 + 4 × 2 = ☐" (order of operations).
 * Ranges and rules come from the skill's pack params.
 */
export interface MulDivParams {
  op: 'x' | '÷';
  /** Multiplication: the two factors. Division: divisor (a) and quotient (b). */
  a: [number, number];
  b: [number, number];
  /** Factors are multiplied by these powers of ten (×10, ×100...). */
  scaleB?: number[];
  /** Pick the second number from this list instead of the range (e.g. [2, 5, 10]). */
  bSet?: number[];
  /** Pick the first number from this list (e.g. divide only by 2, 5 and 10). */
  aSet?: number[];
  /** Order-of-operations skill: Learn shows "x + a × b". */
  order?: boolean;
  remainder?: boolean;
  stories?: { mul: string[]; div: string[]; things: string[] };
}

/** Reads an expression aloud: "3 + 4 × 2 = ☐" -> "3 ועוד 4 כפול 2 שווה כמה". */
const sayExpr = (e: string) =>
  e.replace(/[()]/g, '').replace(/\+/g, 'ועוד').replace(/−/g, 'פחות').replace(/×/g, 'כפול').replace(/÷/g, 'לחלק ל').replace('=', 'שווה').replace('☐', 'כמה').replace(/\s+/g, ' ').trim();

const digits = (n: number) => String(n).split('').reverse().map(Number);

/** Multiplying digit by digit and forgetting to carry. */
function noCarryProduct(a: number, b: number): number {
  if (b > 9) return a * b;
  return digits(a).reduce((s, d, i) => s + ((d * b) % 10) * 10 ** i, 0);
}

function pair(p: MulDivParams, rand: () => number): [number, number] {
  const a = p.aSet?.length ? pick(rand, p.aSet) : randInt(rand, p.a[0], p.a[1]);
  let b = p.bSet?.length ? pick(rand, p.bSet) : randInt(rand, p.b[0], p.b[1]);
  if (p.scaleB?.length) b *= pick(rand, p.scaleB);
  return [a, b];
}

function vars(a: number, b: number, extra: Record<string, number | string> = {}) {
  return { a, b, c: a * b, aTens: Math.floor(a / 10) * 10, aOnes: a % 10, partTens: Math.floor(a / 10) * 10 * b, partOnes: (a % 10) * b, ...extra };
}

function mulMistakes(a: number, b: number): Record<string, number> {
  return { addInstead: a + b, tableNext: a * (b + 1), tablePrev: a * Math.max(0, b - 1), noCarry: noCarryProduct(a, b) };
}

const gen = makeKitGenerator<MulDivParams>({
  kinds: {
    result(p, rand) {
      const [a, b] = pair(p, rand);
      if (p.op === 'x') {
        return { id: `${a},${b}`, near: `x${Math.min(a, b)},${Math.max(a, b)}`, expr: `${sep(a)} × ${sep(b)} = ☐`, speech: `${a} כפול ${b}`, answer: a * b, mistakes: mulMistakes(a, b), vars: vars(a, b) };
      }
      const c = a * b;
      if (p.remainder) {
        const r = randInt(rand, 1, a - 1);
        const n = c + r;
        return { id: `${n},${a}`, near: `/${n},${a}`, expr: `${n} ÷ ${a} = ☐ (ש׳ ${r})`, speech: `${n} לחלק ל-${a}, כמה פעמים, ונשארו ${r}?`, answer: b, mistakes: { roundedUp: b + 1, remainderAsAnswer: r }, vars: vars(a, b, { n, r }) };
      }
      return { id: `${c},${a}`, near: `/${c},${a}`, expr: `${sep(c)} ÷ ${a} = ☐`, speech: `${c} לחלק ל-${a}`, answer: b, mistakes: { mulInstead: c * a, subInstead: c - a, tableNext: b + 1 }, vars: vars(a, b) };
    },
    rem(p, rand) {
      const [a, b] = pair(p, rand);
      if (a < 2) return null;
      const r = randInt(rand, 1, a - 1);
      const n = a * b + r;
      return { id: `${n},${a}`, near: `/${n},${a}`, expr: `${n} ÷ ${a} = ${b} (ש׳ ☐)`, speech: `${n} לחלק ל-${a} שווה ${b}. כמה נשאר?`, answer: r, mistakes: { quotientAsRemainder: b, remainderTooBig: r + a }, vars: vars(a, b, { n, r }) };
    },
    missing(p, rand) {
      const [a, b] = pair(p, rand);
      const c = a * b;
      if (p.op === 'x') return { id: `${a},${b}`, near: `x${Math.min(a, b)},${Math.max(a, b)}`, expr: `${sep(a)} × ☐ = ${sep(c)}`, speech: `${a} כפול כמה שווה ${c}?`, answer: b, mistakes: { usedTotal: c, subInstead: c - a, tableNext: b + 1 }, vars: vars(a, b) };
      return { id: `${c},${b}`, near: `/${c},${a}`, expr: `${sep(c)} ÷ ☐ = ${b}`, speech: `${c} לחלק לכמה שווה ${b}?`, answer: a, mistakes: { usedTotal: c, tableNext: a + 1 }, vars: vars(a, b) };
    },
    word(p, rand) {
      const st = p.stories;
      if (!st) return null;
      let [a, b] = pair(p, rand);
      if (a < 2 || b < 2) return null;
      // Stories read best as "a few groups of many": 4 boxes of 300, not 300 boxes of 4.
      if (p.op === 'x' && a > b) [a, b] = [b, a];
      const list = p.op === 'x' ? st.mul : st.div;
      const t = randInt(rand, 0, list.length - 1);
      const k = randInt(rand, 0, st.things.length - 1);
      const text = list[t].replace(/\{a\}/g, sep(a)).replace(/\{b\}/g, sep(b)).replace(/\{c\}/g, sep(a * b)).replace(/\{thing\}/g, st.things[k]);
      const d: Draft = { id: `${a},${b}|${t},${k}`, near: p.op === 'x' ? `x${Math.min(a, b)},${Math.max(a, b)}` : `/${a * b},${a}`, prompt: text, speech: text, answer: p.op === 'x' ? a * b : b, vars: vars(a, b) };
      d.mistakes = p.op === 'x' ? mulMistakes(a, b) : { mulInstead: a * b * a, tableNext: b + 1 };
      return d;
    },
    truefalse(p, rand) {
      const [a, b] = pair(p, rand);
      const c = a * b;
      const right = rand() < 0.5;
      if (p.op === 'x') {
        const wrongs = Object.values(mulMistakes(a, b)).filter((v) => v !== c);
        const shown = right || !wrongs.length ? c : pick(rand, wrongs);
        return { id: `${a},${b},${shown}`, near: `x${Math.min(a, b)},${Math.max(a, b)}`, expr: `${sep(a)} × ${sep(b)} = ${sep(shown)}`, prompt: 'נכון או לא נכון?', speech: `האם ${a} כפול ${b} שווה ${shown}?`, answer: shown === c ? 'yes' : 'no', mode: 'yesno', vars: vars(a, b, { shown }) };
      }
      const shown = right ? b : b + pick(rand, [1, -1, 2]);
      if (shown < 0) return null;
      return { id: `${c},${a},${shown}`, near: `/${c},${a}`, expr: `${sep(c)} ÷ ${a} = ${shown}`, prompt: 'נכון או לא נכון?', speech: `האם ${c} לחלק ל-${a} שווה ${shown}?`, answer: shown === b ? 'yes' : 'no', mode: 'yesno', vars: vars(a, b, { shown }) };
    },
    order(p, rand) {
      const [a, b] = pair(p, rand);
      const x = randInt(rand, 2, 20);
      const form = randInt(rand, 0, 3);
      const exprs = [
        [`${x} + ${a} × ${b} = ☐`, x + a * b, (x + a) * b],
        [`${a} × ${b} − ${Math.min(x, a * b)} = ☐`, a * b - Math.min(x, a * b), a * (b - Math.min(x, a * b))],
        [`( ${x} + ${a} ) × ${b} = ☐`, (x + a) * b, x + a * b],
        [`${x * a + a * b} − ${a} × ${b} = ☐`, x * a, (x * a + a * b - a) * b]
      ] as const;
      const [expr, ans, wrong] = exprs[form];
      if (ans < 0) return null;
      return { id: `${form}|${x},${a},${b}`, near: `o${x},${a},${b}`, expr, speech: sayExpr(expr), answer: ans, mistakes: { leftToRight: wrong < 0 ? ans + 1 : wrong }, vars: vars(a, b, { x }) };
    }
  },
  example(skill, ex) {
    const p = skill.params as unknown as MulDivParams;
    const a = ex.a ?? 2;
    const b = ex.b ?? 2;
    if (p.order) {
      const x = ex.x ?? 3;
      return { vars: { ...vars(a, b, { x }), op: 'x', ans: x + a * b }, expr: `${x} + ${a} × ${b} = ☐`, speech: `${x} ועוד ${a} כפול ${b}` };
    }
    if (p.op === 'x') return { vars: { ...vars(a, b), op: 'x', ans: a * b }, expr: `${a} × ${b} = ☐`, speech: `${a} כפול ${b}` };
    const r = ex.r ?? 0;
    const n = a * b + r;
    return { vars: { ...vars(a, b, { n, r }), op: '÷', ans: b }, expr: r ? `${n} ÷ ${a} = ☐ (ש׳ ${r})` : `${n} ÷ ${a} = ☐`, speech: `${n} לחלק ל-${a}` };
  }
});

generators.register('muldiv', gen);
