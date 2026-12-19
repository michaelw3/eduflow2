import { generators } from './registry';
import { randInt } from './random';
import { makeKitGenerator, pick } from './kit';
import type { Generator } from '../types';

/**
 * Decimals, percent and ratio: readGrid (a shaded hundred grid), fracToDec "47/100 = ☐",
 * compare "0.5 ☐ 0.45", add/sub "2.35 + 1.4 = ☐", shift "3.47 × 10 = ☐", mulDec, roundDec,
 * percentOf "כמה זה 25% מ-80?", percentFrac "3/4 = ☐%", ratio stories.
 * Numbers are kept as whole numbers of hundredths (or thousandths) so there is no float noise.
 */
export interface DecimalParams {
  /** Decimal places used (1 = tenths, 2 = hundredths, 3 = thousandths). */
  places: number[];
  /** Largest whole part. */
  whole: number;
  /** shift: powers of ten. */
  shifts?: number[];
  /** percentOf: percents to ask. */
  percents?: number[];
  learn?: string;
}

/** A whole number of 10^-p units as a decimal string, trailing zeros trimmed: dec(250, 2) = "2.5". */
export function dec(units: number, p: number): string {
  if (p < 0) return dec(units * 10 ** -p, 0);
  const neg = units < 0;
  const s = String(Math.abs(units)).padStart(p + 1, '0');
  let out = p ? `${s.slice(0, -p)}.${s.slice(-p)}` : s;
  if (p) out = out.replace(/0+$/, '').replace(/\.$/, '');
  return (neg ? '−' : '') + out;
}
const sayDec = (s: string) => s.replace(/(\d+)\.(\d+)/g, '$1 נקודה $2');
const sayExpr = (e: string) => sayDec(e).replace(/\+/g, 'ועוד').replace(/−/g, 'פחות').replace(/×/g, 'כפול').replace(/÷/g, 'לחלק ל').replace('=', 'שווה').replace(/☐/g, 'כמה').replace(/\s+/g, ' ').trim();

const PLACE_NAME: Record<number, string> = { 1: 'עשיריות', 2: 'מאיות', 3: 'אלפיות' };

const gen = makeKitGenerator<DecimalParams>({
  kinds: {
    readGrid(_p, rand) {
      const n = randInt(rand, 1, 99);
      const ans = dec(n, 2);
      return {
        id: `${n}`, near: `g${n}`, prompt: 'איזה מספר מתאר את החלק הצבוע?', speech: 'כמה מתוך מאה הריבועים צבועים? {g:כתוב|כתבי} כמספר עשרוני.', answer: ans,
        mistakes: { wholeNumber: n, tenTimes: n % 10 ? dec(n, 1) : undefined, tooSmall: dec(n, 3) }, distractors: [dec(100 - n, 2)],
        mode: 'choice', vars: { n, tens: Math.floor(n / 10), ones: n % 10, units: n, p: 2, show: 'grid' }, figure: { type: 'grid100', n }
      };
    },
    fracToDec(p, rand) {
      const pl = pick(rand, p.places);
      const den = 10 ** pl;
      const n = randInt(rand, 1, den * Math.max(1, p.whole) - 1);
      if (n % 10 === 0 && pl > 1) return null;
      const ans = dec(n, pl);
      return {
        id: `${n}/${den}`, near: `f${n},${pl}`, expr: `${n}/${den} = ☐`, speech: `${n} חלקי ${den} שווה כמה, כמספר עשרוני?`, answer: ans,
        mistakes: { shiftedUp: dec(n, Math.max(0, pl - 1)), shiftedDown: dec(n, pl + 1) },
        // Tenths and hundredths below 1 fit the hundred grid; otherwise the digits slide past the point.
        vars: (n < den && pl <= 2
          ? { n, den, pl, placeName: PLACE_NAME[pl], units: (n * 100) / den, p: pl, show: 'grid' }
          : { n, den, pl, placeName: PLACE_NAME[pl], a: String(n), k: den, z: pl, dir: 'שמאלה', moves: pl, op: '÷', show: 'shift' }) as Record<string, string | number>
      };
    },
    compare(p, rand) {
      const pa = pick(rand, p.places), pb = pick(rand, p.places);
      const w = randInt(rand, 0, p.whole);
      const a = w * 10 ** pa + randInt(rand, 1, 10 ** pa - 1);
      // Same whole part, so the decimals decide; the longer one is often the smaller (a classic trap).
      const b = w * 10 ** pb + randInt(rand, 1, 10 ** pb - 1);
      const va = a / 10 ** pa, vb = b / 10 ** pb;
      if (Math.abs(va - vb) < 1e-9) return null;
      const sa = dec(a, pa), sb = dec(b, pb);
      if (sa === sb) return null;
      const L = Math.max(pa, pb);
      return {
        id: `${sa},${sb}`, near: `c${sa},${sb}`, expr: `${sa} ☐ ${sb}`, prompt: 'איזה סימן מתאים?', speech: `${sayDec(sa)} או ${sayDec(sb)}?`, answer: va < vb ? '<' : '>', mode: 'compare',
        vars: { a: sa, b: sb, aL: va.toFixed(L), bL: vb.toFixed(L), show: 'align' }
      };
    },
    add(p, rand) {
      return addSub(p, rand, '+');
    },
    sub(p, rand) {
      return addSub(p, rand, '−');
    },
    shift(p, rand) {
      const pl = pick(rand, p.places);
      const n = randInt(rand, 10 ** pl + 1, (p.whole + 1) * 10 ** pl - 1);
      if (n % 10 === 0) return null;
      const k = pick(rand, p.shifts ?? [10, 100]);
      const z = Math.log10(k);
      const mul = rand() < 0.5;
      const sa = dec(n, pl);
      const ans = mul ? dec(n, pl - z) : dec(n, pl + z);
      const wrong = mul ? dec(n, pl + z) : dec(n, Math.max(0, pl - z));
      const expr = `${sa} ${mul ? '×' : '÷'} ${k} = ☐`;
      return {
        id: `${sa}${mul ? 'x' : '/'}${k}`, near: `s${n}`, expr, speech: sayExpr(expr), answer: ans,
        mistakes: { wrongWay: wrong, zerosAdded: mul ? `${sa}${'0'.repeat(z)}` : undefined, oneStep: z > 1 ? (mul ? dec(n, pl - 1) : dec(n, pl + 1)) : undefined },
        vars: { a: sa, k, z, dir: mul ? 'ימינה' : 'שמאלה', moves: z, op: mul ? '×' : '÷', show: 'shift' }
      };
    },
    mulDec(p, rand) {
      const pa = pick(rand, p.places);
      const a = randInt(rand, 1, (p.whole + 1) * 10 ** pa - 1);
      if (a % 10 === 0) return null;
      const byDec = rand() < 0.5 && p.places.includes(1);
      const b = byDec ? randInt(rand, 1, 9) : randInt(rand, 2, 9);
      const pb = byDec ? 1 : 0;
      const sa = dec(a, pa), sb = dec(b, pb);
      const ans = dec(a * b, pa + pb);
      const expr = `${sa} × ${sb} = ☐`;
      return {
        id: `${sa}x${sb}`, near: `m${sa},${sb}`, expr, speech: sayExpr(expr), answer: ans,
        mistakes: { pointLost: String(a * b), pointWrong: dec(a * b, Math.max(0, pa + pb - 1)), pointWrong2: dec(a * b, pa + pb + 1) },
        vars: { a: sa, b: sb, raw: a * b, pts: pa + pb, ans, show: 'mulPoint' }
      };
    },
    roundDec(p, rand) {
      const pl = Math.max(2, pick(rand, p.places));
      const n = randInt(rand, 10 ** pl + 1, (p.whole + 1) * 10 ** pl - 1);
      const to = pl - 1;
      const f = 10;
      if (n % f === 0) return null;
      const lo = Math.floor(n / f), hi = lo + 1;
      const ansU = n % f >= f / 2 ? hi : lo;
      const ans = dec(ansU, to);
      const text = `{g:עגל|עגלי} את ${dec(n, pl)} ${to === 1 ? 'לעשיריות' : to === 0 ? 'לשלמים' : 'למאיות'}`;
      return {
        id: `${n},${pl}`, near: `r${n}`, prompt: text, speech: sayDec(text), answer: ans,
        mistakes: { otherWay: dec(ansU === hi ? lo : hi, to), truncated: dec(Math.floor(n / 100), Math.max(0, pl - 2)) },
        distractors: [dec(n, pl + 1)], mode: 'choice',
        vars: { n: dec(n, pl), lo: lo * f, hi: hi * f, pts: String(n), scale: 10 ** pl, loS: dec(lo, to), hiS: dec(hi, to), half: dec(lo * 10 + 5, pl), ansS: ans },
        widget: 'markLine'
      };
    },
    percentOf(p, rand) {
      const pc = pick(rand, p.percents ?? [10, 20, 25, 50, 75]);
      const step = 100 / gcdN(pc, 100);
      const N = step * randInt(rand, 1, Math.max(1, Math.floor(400 / step)));
      if (N > 400) return null;
      const ans = (N * pc) / 100;
      const text = `כמה זה ${pc}% מ-${N}?`;
      return {
        id: `${pc}|${N}`, near: `p${pc},${N}`, prompt: text, speech: `כמה זה ${pc} אחוז מ-${N}?`, answer: ans,
        mistakes: { tenth: pc !== 10 ? N / 10 : undefined, minus: N - pc > 0 && N - pc !== ans ? N - pc : undefined, rest: N - ans !== ans ? N - ans : undefined },
        vars: { pc, N, one: N / 100, fracText: PCT_FRAC[pc] ?? `${pc}/100`, show: 'percent' }
      };
    },
    percentFrac(_p, rand) {
      const pairs = Object.entries(PCT_FRAC);
      const [pc, fr] = pick(rand, pairs);
      const [n, d] = fr.split('/').map(Number);
      const k = pick(rand, [1, 1, 2, 3, 4, 5].filter((x) => d * x <= 100 && 100 % (d * x) === 0 || x === 1));
      const expr = `${n * k}/${d * k} = ☐%`;
      return {
        id: `${n * k}/${d * k}`, near: `q${pc}`, expr, speech: `${n * k} חלקי ${d * k} שווה כמה אחוזים?`, answer: Number(pc),
        mistakes: { topOnly: n * k !== Number(pc) ? n * k : undefined, bottom: d * k !== Number(pc) ? d * k : undefined },
        vars: { pc, fracText: fr, n: n * k, d: d * k, show: 'percent', N: 100, cells: 'pct' }
      };
    },
    ratio(_p, rand) {
      const a = randInt(rand, 1, 5), b = randInt(rand, 2, 7);
      if (a === b || gcdN(a, b) > 1) return null;
      const k = randInt(rand, 2, 9);
      const [x, y] = pick(rand, PAIRS);
      const askB = rand() < 0.5;
      const text = askB
        ? `על כל ${a} ${x} יש ${b} ${y}. יש ${a * k} ${x}. כמה ${y} יש?`
        : `על כל ${a} ${x} יש ${b} ${y}. יש ${b * k} ${y}. כמה ${x} יש?`;
      const ans = askB ? b * k : a * k;
      return {
        id: `${a}:${b}|${k}|${askB ? 'b' : 'a'}|${x}`, near: `t${a}:${b},${k}`, prompt: text, speech: text, answer: ans,
        mistakes: { added: askB ? a * k + (b - a) : b * k - (b - a), timesWrong: askB ? a * k * b : b * k * a },
        vars: { a, b, k, x, y, ka: a * k, kb: b * k, show: 'ratio' }
      };
    }
  },
  example(skill, ex): ReturnType<Generator['example']> {
    const p = skill.params as unknown as DecimalParams;
    switch (p.learn) {
      case 'shift': {
        const n = ex.n ?? 347, pl = ex.pl ?? 2, k = ex.k ?? 10;
        const z = Math.log10(k);
        const sa = dec(n, pl);
        return { vars: { a: sa, k, z, dir: 'ימינה', moves: z, op: '×', show: 'shift', ans: dec(n, pl - z) }, expr: `${sa} × ${k} = ☐`, speech: sayExpr(`${sa} × ${k} = ☐`) };
      }
      case 'add': {
        const a = ex.a ?? 235, b = ex.b ?? 140;
        return { vars: { a: dec(a, 2), b: dec(b, 2), aL: (a / 100).toFixed(2), bL: (b / 100).toFixed(2), sign: '+', show: 'column', ans: dec(a + b, 2) }, expr: `${dec(a, 2)} + ${dec(b, 2)} = ☐`, speech: sayExpr(`${dec(a, 2)} + ${dec(b, 2)} = ☐`) };
      }
      case 'percent': {
        const pc = ex.pc ?? 25, N = ex.N ?? 80;
        return { vars: { pc, N, one: N / 100, fracText: PCT_FRAC[pc] ?? `${pc}/100`, show: 'percent', ans: (N * pc) / 100 }, prompt: `כמה זה ${pc}% מ-${N}?`, expr: '', speech: `כמה זה ${pc} אחוז מ-${N}?` };
      }
      case 'ratio': {
        const a = ex.a ?? 2, b = ex.b ?? 3, k = ex.k ?? 4;
        return { vars: { a, b, k, x: 'כחולים', y: 'אדומים', ka: a * k, kb: b * k, show: 'ratio', ans: b * k }, prompt: `על כל ${a} כחולים יש ${b} אדומים. יש ${a * k} כחולים. כמה אדומים?`, expr: '', speech: 'יחס' };
      }
      default: {
        const n = ex.n ?? 37;
        return { vars: { n, tens: Math.floor(n / 10), ones: n % 10, units: n, p: 2, show: 'grid', ans: dec(n, 2) }, expr: `${n}/100 = ☐`, speech: `${n} חלקי 100` };
      }
    }
  }
});

function gcdN(a: number, b: number): number {
  return b ? gcdN(b, a % b) : a;
}
const PCT_FRAC: Record<number, string> = { 10: '1/10', 20: '1/5', 25: '1/4', 50: '1/2', 75: '3/4', 40: '2/5', 60: '3/5', 80: '4/5', 30: '3/10', 70: '7/10', 90: '9/10', 5: '1/20' };
const PAIRS: [string, string][] = [['כחולים', 'אדומים'], ['בנים', 'בנות'], ['כפות סוכר', 'כוסות מים'], ['חתולים', 'כלבים'], ['עפרונות', 'מחקים'], ['תפוחים', 'אגסים']];

function addSub(p: DecimalParams, rand: () => number, sign: '+' | '−') {
  const pa = pick(rand, p.places), pb = pick(rand, p.places);
  const L = Math.max(pa, pb);
  const a = randInt(rand, 1, (p.whole + 1) * 10 ** pa - 1);
  const b = randInt(rand, 1, (p.whole + 1) * 10 ** pb - 1);
  const A = a * 10 ** (L - pa), B = b * 10 ** (L - pb);
  if (sign === '−' && A <= B) return null;
  const sa = dec(a, pa), sb = dec(b, pb);
  if (!sa.includes('.') && !sb.includes('.')) return null;
  const R = sign === '+' ? A + B : A - B;
  const ans = dec(R, L);
  // The classic mistake: lining the digits up on the right instead of at the point.
  const rightAligned = sign === '+' ? a + b : a - b;
  const misP = Math.max(pa, pb);
  const expr = `${sa} ${sign} ${sb} = ☐`;
  return {
    id: `${sa}${sign}${sb}`, near: `${sign}${sa},${sb}`, expr, speech: sayExpr(expr), answer: ans,
    mistakes: { misaligned: pa !== pb && rightAligned > 0 ? dec(rightAligned, misP) : undefined, carryLost: dec(R - 10, L) },
    vars: { a: sa, b: sb, aL: (A / 10 ** L).toFixed(L), bL: (B / 10 ** L).toFixed(L), sign, show: 'column' }
  };
}

generators.register('decimal', gen);
