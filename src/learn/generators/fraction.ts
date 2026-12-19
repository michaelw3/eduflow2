import { generators } from './registry';
import { randInt } from './random';
import { makeKitGenerator, pick, type Draft } from './kit';
import type { Generator } from '../types';

/**
 * Fractions, asked several ways: identify (a shaded picture), compare, equivalent, simplify,
 * addSame/subSame, ofNumber ("3/4 of 20"), mixed/toImproper, addDiff/subDiff, mulWhole, mulFrac, divFrac.
 * Fractions are written "3/4" and mixed numbers "1 3/4"; MathText stacks them.
 */
export interface FractionParams {
  /** Denominators to use. */
  dens: number[];
  /** compare: same denominator, same numerator, or anything (may be equal). */
  cmp?: ('den' | 'num' | 'any')[];
  /** Scale factors for equivalent / simplify. */
  k?: [number, number];
  /** ofNumber: largest whole amount. */
  maxOf?: number;
  /** mulWhole: whole numbers to multiply by. */
  whole?: [number, number];
  /** Which Learn scene the skill's examples show. */
  learn?: string;
}

export const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : Math.abs(a));
export const lcm = (a: number, b: number) => (a / gcd(a, b)) * b;

/** n/d in simplest form, as a whole number or mixed number when it is 1 or more. */
export function fracText(n: number, d: number, simplify = true): string {
  const g = simplify ? gcd(n, d) : 1;
  const [a, b] = [n / g, d / g];
  if (a % b === 0) return String(a / b);
  if (a > b) return `${Math.floor(a / b)} ${a % b}/${b}`;
  return `${a}/${b}`;
}
/** The value of "3/4", "1 3/4" or "2". */
export function fracValue(s: string): number {
  const m = /^(?:(\d+) )?(\d+)\/(\d+)$/.exec(s);
  if (!m) return Number(s);
  return Number(m[1] ?? 0) + Number(m[2]) / Number(m[3]);
}

const NAMES: Record<number, [string, string]> = {
  2: ['חצי', 'חצאים'], 3: ['שליש', 'שלישים'], 4: ['רבע', 'רבעים'], 5: ['חמישית', 'חמישיות'], 6: ['שישית', 'שישיות'],
  7: ['שביעית', 'שביעיות'], 8: ['שמינית', 'שמיניות'], 9: ['תשיעית', 'תשיעיות'], 10: ['עשירית', 'עשיריות']
};
/** How the voice reads a fraction: "3 רבעים", "חצי", otherwise "5 חלקי 12". */
export function sayFrac(s: string): string {
  const m = /^(?:(\d+) )?(\d+)\/(\d+)$/.exec(s);
  if (!m) return s;
  const [, w, n, d] = m;
  const name = NAMES[Number(d)];
  const core = name ? (n === '1' ? name[0] : `${n} ${name[1]}`) : `${n} חלקי ${d}`;
  return w ? `${w} ו${core}` : core;
}
const sayExpr = (e: string) =>
  e.replace(/(?:\d+ )?\d+\/\d+/g, (f) => sayFrac(f)).replace(/\+/g, 'ועוד').replace(/−/g, 'פחות').replace(/×/g, 'כפול').replace(/÷/g, 'לחלק ל').replace('=', 'שווה').replace(/☐/g, 'כמה').replace(/\s+/g, ' ').trim();

/** Wrong options must never be worth the same as the answer (2/4 next to 1/2). */
function unequal(answer: string, mistakes: Record<string, string | undefined>): Record<string, string | undefined> {
  const v = fracValue(answer);
  return Object.fromEntries(Object.entries(mistakes).map(([k, m]) => [k, m !== undefined && Math.abs(fracValue(m) - v) > 1e-9 ? m : undefined]));
}

const f = (n: number, d: number) => `${n}/${d}`;

const gen = makeKitGenerator<FractionParams>({
  kinds: {
    identify(p, rand) {
      const d = pick(rand, p.dens);
      const n = randInt(rand, 1, d - 1);
      const shape = rand() < 0.5 ? 'bar' : 'circle';
      const ans = f(n, d);
      return {
        id: `${n}/${d}|${shape}`, near: `f${n}/${d}`, prompt: 'איזה חלק צבוע?', speech: 'איזה חלק מהצורה צבוע?', answer: ans,
        mistakes: unequal(ans, { countedUnshaded: f(d - n, d), shadedOverUnshaded: d - n !== n ? f(n, d - n) : undefined, flipped: f(d, n) }),
        distractors: [f(n, d + 1), f(n + 1, d)].filter((x) => fracValue(x) !== n / d),
        vars: { n, d, un: d - n, show: 'parts' }, figure: { type: 'fraction', shape, n, d }, mode: 'choice'
      };
    },
    compare(p, rand) {
      const how = pick(rand, p.cmp ?? ['den']);
      let n1: number, d1: number, n2: number, d2: number;
      if (how === 'den') {
        d1 = d2 = pick(rand, p.dens.filter((x) => x > 2));
        n1 = randInt(rand, 1, d1 - 1);
        n2 = randInt(rand, 1, d1 - 1);
      } else if (how === 'num') {
        d1 = pick(rand, p.dens);
        d2 = pick(rand, p.dens);
        n1 = n2 = randInt(rand, 1, Math.min(d1, d2) - 1);
      } else {
        d1 = pick(rand, p.dens);
        d2 = pick(rand, p.dens);
        n1 = randInt(rand, 1, d1 - 1);
        n2 = rand() < 0.25 && (n1 * d2) % d1 === 0 ? (n1 * d2) / d1 : randInt(rand, 1, d2 - 1);
      }
      if (n1 < 1 || n2 < 1 || (n1 === n2 && d1 === d2)) return null;
      const v1 = n1 / d1, v2 = n2 / d2;
      const ans = Math.abs(v1 - v2) < 1e-9 ? '=' : v1 < v2 ? '<' : '>';
      const L = lcm(d1, d2);
      const tip = how === 'den' ? 'כשהמכנה זהה, משווים את המונים.' : how === 'num' ? 'כשהמונה זהה, מכנה גדול יותר אומר חלקים קטנים יותר.' : `מביאים למכנה משותף: ${f(n1 * (L / d1), L)} ו-${f(n2 * (L / d2), L)}.`;
      return {
        id: `${n1}/${d1},${n2}/${d2}`, near: `c${n1}/${d1},${n2}/${d2}`, expr: `${f(n1, d1)} ☐ ${f(n2, d2)}`, prompt: 'איזה סימן מתאים?', speech: `${sayFrac(f(n1, d1))} או ${sayFrac(f(n2, d2))}?`, answer: ans, mode: 'compare',
        vars: { x1: f(n1, d1), x2: f(n2, d2), tip, show: 'compare', n: n1, d: d1, n2, d2 }
      };
    },
    equivalent(p, rand) {
      const d = pick(rand, p.dens);
      const n = randInt(rand, 1, d - 1);
      const k = randInt(rand, ...(p.k ?? [2, 5]));
      const top = rand() < 0.6;
      const ans = top ? n * k : d * k;
      return {
        id: `${n}/${d}|${k}|${top ? 't' : 'b'}`, near: `e${n}/${d}`, expr: top ? `${f(n, d)} = ☐/${d * k}` : `${f(n, d)} = ${n * k}/☐`, speech: `${sayFrac(f(n, d))} שווה ל${top ? `כמה חלקי ${d * k}` : `${n * k} חלקי כמה`}?`, answer: ans,
        mistakes: top ? { addInstead: n + (d * k - d), sameTop: n } : { addInstead: d + (n * k - n), sameBottom: d },
        vars: { n, d, k, nk: n * k, dk: d * k, x1: f(n, d), x2: f(n * k, d * k), show: 'equiv' }
      };
    },
    simplify(p, rand) {
      const d = pick(rand, p.dens.filter((x) => x > 2));
      const n = randInt(rand, 1, d - 1);
      if (gcd(n, d) !== 1) return null;
      const k = randInt(rand, ...(p.k ?? [2, 5]));
      const ans = f(n, d);
      return {
        id: `${n * k}/${d * k}`, near: `e${n}/${d}`, expr: `${f(n * k, d * k)} = ☐`, prompt: 'צמצמו עד הסוף', speech: `צמצמו את ${sayFrac(f(n * k, d * k))} עד הסוף`, answer: ans,
        mistakes: unequal(ans, { topOnly: f(n, d * k), bottomOnly: f(n * k, d) }),
        distractors: [f(n + 1, d), f(n, d + 1), f(Math.max(1, n - 1), d)].filter((x) => fracValue(x) !== n / d),
        mode: 'choice', vars: { n, d, k, nk: n * k, dk: d * k, x1: f(n, d), x2: f(n * k, d * k), show: 'equiv' }
      };
    },
    addSame(p, rand) {
      const d = pick(rand, p.dens.filter((x) => x > 2));
      const a = randInt(rand, 1, d - 2);
      const b = randInt(rand, 1, d - 1 - a);
      const ans = f(a + b, d);
      return {
        id: `${a},${b}/${d}`, near: `a${a},${b}/${d}`, expr: `${f(a, d)} + ${f(b, d)} = ☐`, speech: sayExpr(`${f(a, d)} + ${f(b, d)} = ☐`), answer: ans,
        mistakes: unequal(ans, { addDen: f(a + b, d + d), oneOff: f(a + b + 1, d) }), distractors: [f(Math.abs(a - b) || a + b + 2, d)],
        mode: 'choice', vars: { a, b, d, s: a + b, op: 'מחברים', sign: '+', show: 'add' }
      };
    },
    subSame(p, rand) {
      const d = pick(rand, p.dens.filter((x) => x > 2));
      const a = randInt(rand, 2, d - 1);
      const b = randInt(rand, 1, a - 1);
      const ans = f(a - b, d);
      return {
        id: `${a},${b}/${d}`, near: `s${a},${b}/${d}`, expr: `${f(a, d)} − ${f(b, d)} = ☐`, speech: sayExpr(`${f(a, d)} − ${f(b, d)} = ☐`), answer: ans,
        mistakes: unequal(ans, { oneOff: f(a - b + 1, d), addedInstead: a + b < d ? f(a + b, d) : undefined }),
        distractors: [f(Math.max(1, a - b - 1), d), f(a, d), f(a - b, d + 1), f(a + b, d)],
        mode: 'choice', vars: { a, b, d, s: a - b, op: 'מחסרים', sign: '−', show: 'sub' }
      };
    },
    ofNumber(p, rand) {
      const d = pick(rand, p.dens);
      const n = randInt(rand, 1, d - 1);
      const unit = randInt(rand, 2, Math.max(2, Math.floor((p.maxOf ?? 60) / d)));
      const N = unit * d;
      const text = `כמה זה ${f(n, d)} מ-${N}?`;
      return {
        id: `${n}/${d}|${N}`, near: `o${n}/${d},${N}`, prompt: text, speech: `כמה זה ${sayFrac(f(n, d))} מ-${N}?`, answer: n * unit,
        mistakes: { onlyOnePart: n > 1 ? unit : undefined, forgotDivide: N * n, divByTop: N % n === 0 && n > 1 ? N / n : undefined },
        vars: { n, d, N, unit, show: 'of' }
      };
    },
    mixed(p, rand) {
      const d = pick(rand, p.dens);
      const n = randInt(rand, d + 1, d * 3 + d - 1);
      if (n % d === 0) return null;
      const w = Math.floor(n / d), r = n % d;
      const ans = `${w} ${f(r, d)}`;
      return {
        id: `${n}/${d}`, near: `m${n}/${d}`, expr: `${f(n, d)} = ☐`, speech: `${n} חלקי ${d} שווה כמה שלמים וחלקים?`, answer: ans,
        mistakes: { wholeUp: `${w + 1} ${f(r, d)}`, remWrong: d - r !== r ? `${w} ${f(d - r, d)}` : undefined, swapped: r !== w && w < d ? `${r} ${f(w, d)}` : undefined },
        distractors: [w > 1 ? `${w - 1} ${f(r, d)}` : `${w + 2} ${f(r, d)}`],
        mode: 'choice', vars: { n, d, w, r, x1: f(n, d), show: 'mixed' }
      };
    },
    toImproper(p, rand) {
      const d = pick(rand, p.dens);
      const w = randInt(rand, 1, 4);
      const r = randInt(rand, 1, d - 1);
      const ans = w * d + r;
      return {
        id: `${w} ${r}/${d}`, near: `m${ans}/${d}`, expr: `${w} ${f(r, d)} = ☐/${d}`, speech: `${w} ו${sayFrac(f(r, d))} שווה כמה חלקי ${d}?`, answer: ans,
        mistakes: { addNum: w + r, noAdd: w * d, wholeTimesTop: w * r + d },
        vars: { n: ans, d, w, r, wd: w * d, x1: `${w} ${f(r, d)}`, show: 'mixed' }
      };
    },
    addDiff(p, rand) {
      return diff(p, rand, '+');
    },
    subDiff(p, rand) {
      return diff(p, rand, '−');
    },
    mulWhole(p, rand) {
      const b = pick(rand, p.dens);
      const a = randInt(rand, 1, b - 1);
      if (gcd(a, b) > 1) return null;
      const N = randInt(rand, ...(p.whole ?? [2, 6]));
      const ans = fracText(N * a, b);
      return {
        id: `${N}x${a}/${b}`, near: `w${N},${a}/${b}`, expr: `${N} × ${f(a, b)} = ☐`, speech: sayExpr(`${N} × ${f(a, b)} = ☐`), answer: ans,
        mistakes: unequal(ans, { bothTimes: f(N * a, N * b), topOnly: fracText(a, N * b) }), distractors: [fracText(N * a + 1, b), fracText(N + a, b)],
        mode: 'choice', vars: { N, a, b, Na: N * a, x1: f(a, b), n: N * a, d: b, show: 'mixed' }
      };
    },
    mulFrac(p, rand) {
      const b = pick(rand, p.dens), e = pick(rand, p.dens);
      const a = randInt(rand, 1, b - 1), c = randInt(rand, 1, e - 1);
      if (gcd(a, b) > 1 || gcd(c, e) > 1) return null;
      const ans = fracText(a * c, b * e);
      return {
        id: `${a}/${b}x${c}/${e}`, near: `x${a}/${b},${c}/${e}`, expr: `${f(a, b)} × ${f(c, e)} = ☐`, speech: sayExpr(`${f(a, b)} × ${f(c, e)} = ☐`), answer: ans,
        mistakes: unequal(ans, { crossMul: fracText(a * e, b * c), addAll: fracText(a + c, b + e) }), distractors: [fracText(a * c, b + e), fracText(a * c + 1, b * e)],
        mode: 'choice', vars: { a, b, c, e, ac: a * c, be: b * e, show: 'area' }
      };
    },
    divFrac(p, rand) {
      const b = pick(rand, p.dens), e = pick(rand, p.dens);
      const a = randInt(rand, 1, b - 1), c = randInt(rand, 1, e - 1);
      if (gcd(a, b) > 1 || gcd(c, e) > 1) return null;
      const ans = fracText(a * e, b * c);
      return {
        id: `${a}/${b}÷${c}/${e}`, near: `d${a}/${b},${c}/${e}`, expr: `${f(a, b)} ÷ ${f(c, e)} = ☐`, speech: sayExpr(`${f(a, b)} ÷ ${f(c, e)} = ☐`), answer: ans,
        mistakes: unequal(ans, { multipliedInstead: fracText(a * c, b * e), flippedFirst: fracText(b * c, a * e) }), distractors: [fracText(a * e + 1, b * c), fracText(a + e, b + c)],
        mode: 'choice', vars: { a, b, c, e, x1: f(a, b), x2: f(c, e), inv: f(e, c), show: 'div' }
      };
    }
  },
  example(skill, ex): ReturnType<Generator['example']> {
    const p = skill.params as unknown as FractionParams;
    const n = ex.n ?? 1, d = ex.d ?? 4;
    switch (p.learn) {
      case 'compare': {
        const n2 = ex.n2 ?? 2, d2 = ex.d2 ?? d;
        const ans = n / d === n2 / d2 ? '=' : n / d < n2 / d2 ? '<' : '>';
        return { vars: { n, d, n2, d2, x1: f(n, d), x2: f(n2, d2), show: 'compare', ans }, expr: `${f(n, d)} ☐ ${f(n2, d2)}`, speech: `${sayFrac(f(n, d))} או ${sayFrac(f(n2, d2))}?` };
      }
      case 'equiv': {
        const k = ex.k ?? 2;
        return { vars: { n, d, k, nk: n * k, dk: d * k, x1: f(n, d), x2: f(n * k, d * k), show: 'equiv', ans: n * k }, expr: `${f(n, d)} = ☐/${d * k}`, speech: `${sayFrac(f(n, d))} שווה לכמה חלקי ${d * k}?` };
      }
      case 'add': {
        const b = ex.b ?? 1;
        return { vars: { a: n, b, d, s: n + b, op: 'מחברים', sign: '+', show: 'add', ans: f(n + b, d) }, expr: `${f(n, d)} + ${f(b, d)} = ☐`, speech: sayExpr(`${f(n, d)} + ${f(b, d)} = ☐`) };
      }
      case 'of': {
        const N = ex.N ?? 12;
        return { vars: { n, d, N, unit: N / d, show: 'of', ans: (N / d) * n }, prompt: `כמה זה ${f(n, d)} מ-${N}?`, expr: '', speech: `כמה זה ${sayFrac(f(n, d))} מ-${N}?` };
      }
      case 'mixed': {
        const w = Math.floor(n / d), r = n % d;
        return { vars: { n, d, w, r, x1: f(n, d), show: 'mixed', ans: `${w} ${f(r, d)}` }, expr: `${f(n, d)} = ☐`, speech: `${n} חלקי ${d}` };
      }
      case 'common': {
        const a = n, b = d, c = ex.c ?? 1, e = ex.e ?? 3;
        const L = lcm(b, e);
        return { vars: { a, b, c, e, L, e1: f(a * (L / b), L), e2: f(c * (L / e), L), sign: '+', show: 'common', ans: fracText(a * e + c * b, b * e) }, expr: `${f(a, b)} + ${f(c, e)} = ☐`, speech: sayExpr(`${f(a, b)} + ${f(c, e)} = ☐`) };
      }
      case 'area': {
        const a = n, b = d, c = ex.c ?? 1, e = ex.e ?? 2;
        return { vars: { a, b, c, e, ac: a * c, be: b * e, show: 'area', ans: fracText(a * c, b * e) }, expr: `${f(a, b)} × ${f(c, e)} = ☐`, speech: sayExpr(`${f(a, b)} × ${f(c, e)} = ☐`) };
      }
      case 'div': {
        const a = n, b = d, c = ex.c ?? 1, e = ex.e ?? 2;
        return { vars: { a, b, c, e, x1: f(a, b), x2: f(c, e), inv: f(e, c), show: 'div', ans: fracText(a * e, b * c) }, expr: `${f(a, b)} ÷ ${f(c, e)} = ☐`, speech: sayExpr(`${f(a, b)} ÷ ${f(c, e)} = ☐`) };
      }
      default:
        return { vars: { n, d, un: d - n, show: 'parts', ans: f(n, d) }, prompt: 'איזה חלק נצבע?', expr: '', speech: `${n} מתוך ${d} חלקים` };
    }
  }
});

function diff(p: FractionParams, rand: () => number, sign: '+' | '−'): Draft | null {
  const b = pick(rand, p.dens), e = pick(rand, p.dens);
  if (b === e) return null;
  const a = randInt(rand, 1, b - 1), c = randInt(rand, 1, e - 1);
  if (gcd(a, b) > 1 || gcd(c, e) > 1) return null;
  const top = sign === '+' ? a * e + c * b : a * e - c * b;
  if (top <= 0) return null;
  const L = lcm(b, e);
  const ans = fracText(top, b * e);
  const naive = sign === '+' ? fracText(a + c, b + e) : a - c > 0 ? fracText(a - c, Math.abs(b - e) || 1) : undefined;
  const expr = `${f(a, b)} ${sign} ${f(c, e)} = ☐`;
  return {
    id: `${a}/${b}${sign}${c}/${e}`, near: `${sign}${a}/${b},${c}/${e}`, expr, speech: sayExpr(expr), answer: ans,
    mistakes: unequal(ans, { addAll: naive, sameDenOnly: fracText(sign === '+' ? a + c : Math.abs(a - c) || 1, L) }), distractors: [fracText(top + 1, b * e), fracText(top + L / 2 > 0 ? top + b : top, b * e)].filter((x) => x !== ans),
    mode: 'choice', vars: { a, b, c, e, L, e1: f(a * (L / b), L), e2: f(c * (L / e), L), sign, show: 'common' }
  };
}

generators.register('fraction', gen);
