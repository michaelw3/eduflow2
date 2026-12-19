import { generators } from './registry';
import { randInt } from './random';
import { makeKitGenerator, pick, sep } from './kit';

/**
 * Numbers and place value, asked several ways:
 *  tensOnes "כמה עשרות יש ב-47?", digitValue (a marked digit's value), expand "300 + ☐ + 7 = 347",
 *  compare "4,732 ☐ 4,723", round, neighbors "מה המספר שגדול ב-100 מ...", sequence "35, 40, 45, ☐",
 *  divisible (divisibility rules), prime, negCompare (numbers below zero).
 * Ranges come from the skill's pack params.
 */
export interface PlaceParams {
  range: [number, number];
  /** Place values digitValue / round may ask about (1, 10, 100...). */
  places?: number[];
  /** Steps for neighbors and sequence. */
  steps?: number[];
  divisors?: number[];
  /** Range for numbers below zero. */
  neg?: [number, number];
}

/** Hebrew names of each place, with the article ("עמודת המאות"). */
const PLACE_COL: Record<number, string> = {
  1: 'האחדות', 10: 'העשרות', 100: 'המאות', 1000: 'האלפים', 10000: 'עשרות האלפים', 100000: 'מאות האלפים', 1000000: 'המיליונים'
};
/** "to the nearest ..." */
const ROUND_TO: Record<number, string> = { 10: 'לעשרות', 100: 'למאות', 1000: 'לאלפים', 10000: 'לעשרות אלפים', 100000: 'למאות אלפים' };

/** Shows negative numbers with the minus sign the app uses everywhere (−). */
export const signed = (n: number) => (n < 0 ? `−${sep(-n)}` : sep(n));

const pow = (n: number) => 10 ** Math.max(0, String(Math.abs(n)).length - 1);
const digitAt = (n: number, place: number) => Math.floor(n / place) % 10;

/** "4000 + 700 + 30 + 2", skipping zeros. */
export function expandParts(n: number): number[] {
  const out: number[] = [];
  for (let p = pow(n); p >= 1; p /= 10) if (digitAt(n, p)) out.push(digitAt(n, p) * p);
  return out;
}

function base(n: number): Record<string, number | string> {
  return { n: sep(n), num: n, tens: Math.floor(n / 10), ones: n % 10, expanded: expandParts(n).map(sep).join(' + ') };
}

function line(lo: number, hi: number, pts: number[], extra: Record<string, number | string> = {}) {
  return { lo, hi, pts: pts.join(','), ...extra };
}

const isPrime = (n: number) => {
  if (n < 2) return false;
  for (let d = 2; d * d <= n; d++) if (n % d === 0) return false;
  return true;
};
const smallestFactor = (n: number) => {
  for (let d = 2; d * d <= n; d++) if (n % d === 0) return d;
  return n;
};

const RULES: Record<number, string> = {
  2: 'מתחלק ב-2 אם ספרת האחדות זוגית: 0, 2, 4, 6 או 8.',
  3: 'מתחלק ב-3 אם סכום הספרות מתחלק ב-3.',
  4: 'מתחלק ב-4 אם המספר משתי הספרות האחרונות מתחלק ב-4.',
  5: 'מתחלק ב-5 אם ספרת האחדות היא 0 או 5.',
  6: 'מתחלק ב-6 אם הוא מתחלק גם ב-2 וגם ב-3.',
  9: 'מתחלק ב-9 אם סכום הספרות מתחלק ב-9.',
  10: 'מתחלק ב-10 אם ספרת האחדות היא 0.'
};

/** A number with one changed digit, so comparing needs real place-value thinking. */
function closeNumber(n: number, rand: () => number, lo: number, hi: number): number {
  for (let i = 0; i < 20; i++) {
    const p = pow(n) / 10 ** randInt(rand, 0, String(n).length - 1);
    const d = digitAt(n, p);
    const nd = randInt(rand, 0, 9);
    const m = n + (nd - d) * p;
    if (m !== n && m >= lo && m <= hi && String(m).length === String(n).length) return m;
  }
  return n + 1 <= hi ? n + 1 : n - 1;
}

const gen = makeKitGenerator<PlaceParams>({
  kinds: {
    tensOnes(p, rand) {
      const n = randInt(rand, Math.max(10, p.range[0]), Math.min(99, p.range[1]));
      const askTens = rand() < 0.6;
      const t = Math.floor(n / 10), o = n % 10;
      if (!askTens && o === 0) return null;
      return {
        id: `${n}|${askTens ? 't' : 'o'}`, near: `p${n}`, prompt: askTens ? `כמה עשרות יש במספר ${n}?` : `כמה אחדות בודדות יש במספר ${n}?`,
        speech: askTens ? `כמה עשרות יש במספר ${n}?` : `כמה אחדות יש במספר ${n}?`, answer: askTens ? t : o,
        mistakes: askTens ? { swapped: o, wholeNumber: n } : { swapped: t, wholeNumber: n }, mode: 'choice', vars: base(n), widget: 'placeValue'
      };
    },
    digitValue(p, rand) {
      const n = randInt(rand, Math.max(10, p.range[0]), p.range[1]);
      const places = (p.places ?? [1, 10, 100, 1000]).filter((pl) => pl <= pow(n) && digitAt(n, pl) > 0);
      if (!places.length) return null;
      const place = pick(rand, places);
      const d = digitAt(n, place);
      const value = d * place;
      return {
        id: `${n}|${place}`, near: `p${n}`, prompt: 'מה הערך של הספרה המסומנת?', speech: `מה הערך של הספרה ${d} במספר ${n}?`, answer: value,
        mistakes: { digitOnly: d, placeUp: value * 10, placeDown: place > 1 ? value / 10 : undefined },
        mode: 'choice', vars: { ...base(n), d, place, placeCol: PLACE_COL[place] ?? '' }, figure: { type: 'number', n, mark: place }, widget: 'placeValue'
      };
    },
    expand(p, rand) {
      const n = randInt(rand, Math.max(21, p.range[0]), p.range[1]);
      const parts = expandParts(n);
      if (parts.length < 2) return null;
      const i = randInt(rand, 0, parts.length - 1);
      const missing = parts[i];
      const shown = parts.map((v, j) => (j === i ? '☐' : sep(v)));
      const d = digitAt(n, pow(missing));
      return {
        id: `${n}|${i}`, near: `p${n}`, expr: `${shown.join(' + ')} = ${sep(n)}`, speech: `${shown.join(' ועוד ').replace('☐', 'כמה')} שווה ${n}`, answer: missing,
        mistakes: { digitOnly: d, placeUp: missing * 10, placeDown: missing >= 10 ? missing / 10 : undefined },
        vars: { ...base(n), d, place: pow(missing), placeCol: PLACE_COL[pow(missing)] ?? '' }, widget: 'placeValue'
      };
    },
    compare(p, rand) {
      const a = randInt(rand, p.range[0], p.range[1]);
      const b = rand() < 0.15 && a >= 10 ? Number(String(a).split('').reverse().join('')) : closeNumber(a, rand, p.range[0], p.range[1]);
      if (a === b || String(a).length !== String(b).length) return null;
      const ans = a < b ? '<' : '>';
      return { id: `${a},${b}`, near: `c${Math.min(a, b)},${Math.max(a, b)}`, expr: `${sep(a)} ☐ ${sep(b)}`, prompt: 'איזה סימן מתאים?', speech: `${a} או ${b}, מי גדול יותר?`, answer: ans, mode: 'compare', vars: { ...base(a), a: sep(a), b: sep(b) }, widget: 'placeValue' };
    },
    round(p, rand) {
      const place = pick(rand, p.places ?? [10]);
      const n = randInt(rand, Math.max(place + 1, p.range[0]), p.range[1]);
      if (n % place === 0) return null;
      const lo = Math.floor(n / place) * place, hi = lo + place;
      const ans = n - lo >= place / 2 ? hi : lo;
      const wrong = ans === hi ? lo : hi;
      const text = `{g:עגל|עגלי} את ${sep(n)} ${ROUND_TO[place]}`;
      return {
        id: `${n}|${place}`, near: `r${n}`, prompt: text, speech: text, answer: ans,
        mistakes: { otherWay: wrong, wrongPlace: place >= 10 && Math.round(n / (place / 10)) * (place / 10) !== ans ? Math.round(n / (place / 10)) * (place / 10) : undefined },
        distractors: [lo - place, hi + place, lo + place * 2].filter((v) => v >= 0 && v !== ans),
        mode: 'choice', vars: { ...base(n), ...line(lo, hi, [n], { half: sep(lo + place / 2), loS: sep(lo), hiS: sep(hi), ansS: sep(ans), placeTo: ROUND_TO[place] }) }, widget: 'markLine'
      };
    },
    neighbors(p, rand) {
      const s = pick(rand, p.steps ?? [1, 10]);
      const up = rand() < 0.6;
      const n = randInt(rand, Math.max(p.range[0], up ? 0 : s), Math.min(p.range[1], up ? p.range[1] - s : p.range[1]));
      const ans = up ? n + s : n - s;
      const text = up ? `מה המספר שגדול ב-${sep(s)} מ-${sep(n)}?` : `מה המספר שקטן ב-${sep(s)} מ-${sep(n)}?`;
      return {
        id: `${n}|${up ? '+' : '-'}${s}`, near: `n${n}`, prompt: text, speech: text, answer: ans,
        mistakes: { wrongWay: up ? (n - s >= 0 ? n - s : undefined) : n + s, placeUp: up ? n + s * 10 : n - s * 10, placeDown: s >= 10 ? (up ? n + s / 10 : n - s / 10) : undefined },
        vars: { ...base(n), s: sep(s), verb: up ? 'מוסיפים' : 'מורידים', sign: up ? '+' : '−', ansS: sep(ans) }, widget: 'placeValue'
      };
    },
    sequence(p, rand) {
      const s = pick(rand, p.steps ?? [1, 2, 5, 10]);
      const up = rand() < 0.75;
      const span = s * 3;
      let start = randInt(rand, Math.max(p.range[0], up ? 0 : span), Math.min(p.range[1] - (up ? span : 0), p.range[1]));
      if (s >= 2 && rand() < 0.6) start -= start % s;
      if (!up && start - span < 0) return null;
      const seq = [0, 1, 2].map((k) => start + (up ? 1 : -1) * k * s);
      const ans = start + (up ? 1 : -1) * 3 * s;
      if (ans < 0 || ans > p.range[1] + s) return null;
      return {
        id: `${start}|${up ? '+' : '-'}${s}`, near: `s${start}`, expr: `${seq.map(sep).join(' , ')} , ☐`, prompt: 'מה המספר הבא?', speech: `${seq.join(', ')}, מה המספר הבא?`, answer: ans,
        mistakes: { stepOne: up ? seq[2] + 1 : seq[2] - 1, wrongWay: up ? seq[2] - s : seq[2] + s, doubleStep: up ? ans + s : ans - s },
        mode: 'choice', vars: { ...base(start), s: sep(s), verb: up ? 'מוסיפים' : 'מורידים', ...line(Math.min(seq[0], ans), Math.max(seq[0], ans), [...seq, ans], { hop: 1 }) }, widget: 'markLine'
      };
    },
    divisible(p, rand) {
      const d = pick(rand, p.divisors ?? [2, 5, 10]);
      const yes = rand() < 0.5;
      let n = randInt(rand, p.range[0], p.range[1]);
      if (yes) n -= n % d;
      else if (n % d === 0) n += randInt(rand, 1, d - 1);
      if (n < 10 || n > p.range[1]) return null;
      const result = n % d === 0 ? 'כן, בלי שארית' : `לא, נשארת שארית ${n % d}`;
      const digitSum = String(n).split('').reduce((s, c) => s + Number(c), 0);
      return {
        id: `${n}|${d}`, near: `d${n}`, prompt: `האם ${sep(n)} מתחלק ב-${d} בלי שארית?`, speech: `האם ${n} מתחלק ב-${d} בלי שארית?`, answer: n % d === 0 ? 'yes' : 'no',
        mode: 'yesno', vars: { ...base(n), d, rule: RULES[d] ?? '', result, digitSum, last2: n % 100 }, widget: 'divCheck'
      };
    },
    prime(_p, rand) {
      const primes = Array.from({ length: 98 }, (_, i) => i + 2).filter(isPrime);
      const ans = pick(rand, primes.filter((x) => x > 2));
      const composites: number[] = [];
      for (let i = 0; composites.length < 3 && i < 50; i++) {
        const c = randInt(rand, 4, 99);
        if (!isPrime(c) && !composites.includes(c) && (c % 2 === 1 || rand() < 0.4)) composites.push(c);
      }
      if (composites.length < 3) return null;
      const id = [ans, ...[...composites].sort((x, y) => x - y)].join(',');
      return { id, near: `q${ans}`, prompt: 'איזה מספר הוא ראשוני?', speech: 'איזה מספר הוא מספר ראשוני? מתחלק רק ב-1 ובעצמו.', answer: ans, distractors: composites, mode: 'choice', vars: { ...base(ans), num: ans, ex: composites[0], exF: smallestFactor(composites[0]), exQ: composites[0] / smallestFactor(composites[0]) }, widget: 'factorPairs' };
    },
    negCompare(p, rand) {
      const [lo, hi] = p.neg ?? [-20, 20];
      const a = randInt(rand, lo, hi);
      const b = randInt(rand, lo, hi);
      if (a === b || (a >= 0 && b >= 0)) return null;
      const ans = a < b ? '<' : '>';
      const L = Math.min(a, b, 0) - 1, H = Math.max(a, b, 0) + 1;
      return { id: `${a},${b}`, near: `m${Math.min(a, b)},${Math.max(a, b)}`, expr: `${signed(a)} ☐ ${signed(b)}`, prompt: 'איזה סימן מתאים?', speech: `${a < 0 ? 'מינוס ' + -a : a} או ${b < 0 ? 'מינוס ' + -b : b}, מי גדול יותר?`, answer: ans, mode: 'compare', vars: { a: signed(a), b: signed(b), bigger: signed(Math.max(a, b)), ...line(L, H, [a, b]) }, widget: 'markLine' };
    }
  },
  example(skill, ex) {
    const p = skill.params as unknown as PlaceParams & { learn?: string };
    const n = ex.n ?? 347;
    switch (p.learn) {
      case 'round': {
        const place = ex.place ?? 10;
        const lo = Math.floor(n / place) * place, hi = lo + place;
        const ans = n - lo >= place / 2 ? hi : lo;
        return { vars: { ...base(n), ...line(lo, hi, [n], { half: sep(lo + place / 2), loS: sep(lo), hiS: sep(hi), ansS: sep(ans), placeTo: ROUND_TO[place] }), ans }, prompt: `עיגול של ${sep(n)} ${ROUND_TO[place]}`, expr: '', speech: `נעגל את ${n} ${ROUND_TO[place]}` };
      }
      case 'sequence': {
        const s = ex.s ?? 5;
        const seq = [0, 1, 2, 3].map((k) => n + k * s);
        return { vars: { ...base(n), s, verb: 'מוסיפים', ...line(n, seq[3], seq, { hop: 1 }), ans: seq[3] }, expr: `${seq.slice(0, 3).map(sep).join(' , ')} , ☐`, speech: `${seq.slice(0, 3).join(', ')}, מה הבא?` };
      }
      case 'divisible': {
        const d = ex.d ?? 3;
        const digitSum = String(n).split('').reduce((s, c) => s + Number(c), 0);
        return { vars: { ...base(n), d, rule: RULES[d] ?? '', digitSum, last2: n % 100, ans: n % d === 0 ? 'כן' : 'לא', result: n % d === 0 ? 'כן, בלי שארית' : `לא, נשארת שארית ${n % d}` }, prompt: `האם ${sep(n)} מתחלק ב-${d}?`, expr: '', speech: `האם ${n} מתחלק ב-${d}?` };
      }
      case 'prime':
        return { vars: { ...base(n), num: n, ans: isPrime(n) ? 'ראשוני' : 'פריק' }, prompt: `אילו מלבנים אפשר לבנות מ-${n} ריבועים?`, expr: '', speech: `נבנה מלבנים מ-${n} ריבועים` };
      case 'negative': {
        const a = ex.a ?? -3, b = ex.b ?? 2;
        return { vars: { a: signed(a), b: signed(b), bigger: signed(Math.max(a, b)), ...line(Math.min(a, b, 0) - 1, Math.max(a, b, 0) + 1, [a, b]), ans: a < b ? '<' : '>' }, expr: `${signed(a)} ☐ ${signed(b)}`, speech: `מי גדול יותר?` };
      }
      default: {
        const parts = expandParts(n);
        return { vars: { ...base(n), ans: parts[parts.length - 1] }, expr: `${parts.slice(0, -1).map(sep).join(' + ')} + ☐ = ${sep(n)}`, speech: `${n} שווה ${parts.join(' ועוד ')}` };
      }
    }
  }
});

generators.register('place', gen);
