import { generators } from './registry';
import { randInt } from './random';
import { fmt, makeKitGenerator, pick } from './kit';
import type { Generator } from '../types';

/**
 * Measurement: readClock, elapsed ("when does it end?"), duration ("how many minutes?"), ruler,
 * convert (units of length, weight, volume, time, area), timeMix ("1 hour and 20 minutes = ☐ minutes"),
 * compareUnits ("2 ק״ג ☐ 1500 גרם"), coinsSum, change, speed.
 */
export interface MeasureParams {
  /** readClock / elapsed: minute step (60, 30, 15, 5, 1). */
  step?: number;
  /** convert: unit pairs "from>to". */
  pairs?: string[];
  /** convert: allow decimal amounts. */
  decimals?: boolean;
  /** ruler: longest length (cm) and whether half centimetres are used. */
  ruler?: number;
  half?: boolean;
  /** coins / change: coin and note values (shekels). */
  coins?: number[];
  /** change: notes the child pays with. */
  notes?: number[];
  /** change: prices may have agorot. */
  agorot?: boolean;
  learn?: string;
}

/** Each unit's size in the group's base unit. */
const UNITS: Record<string, { group: string; size: number; one: string }> = {
  'מ״מ': { group: 'len', size: 1, one: 'מילימטר' }, 'ס״מ': { group: 'len', size: 10, one: 'סנטימטר' }, 'מ׳': { group: 'len', size: 1000, one: 'מטר' }, 'ק״מ': { group: 'len', size: 1_000_000, one: 'קילומטר' },
  'גרם': { group: 'wt', size: 1, one: 'גרם' }, 'ק״ג': { group: 'wt', size: 1000, one: 'קילוגרם' }, 'טון': { group: 'wt', size: 1_000_000, one: 'טון' },
  'מ״ל': { group: 'vol', size: 1, one: 'מיליליטר' }, 'ליטר': { group: 'vol', size: 1000, one: 'ליטר' },
  'שניות': { group: 'time', size: 1, one: 'שנייה' }, 'דקות': { group: 'time', size: 60, one: 'דקה' }, 'שעות': { group: 'time', size: 3600, one: 'שעה' }, 'ימים': { group: 'time', size: 86400, one: 'יום' }, 'שבועות': { group: 'time', size: 604800, one: 'שבוע' },
  'סמ״ר': { group: 'area', size: 1, one: 'סנטימטר רבוע' }, 'מ״ר': { group: 'area', size: 10000, one: 'מטר רבוע' },
  'סמ״ק': { group: 'cube', size: 1, one: 'סנטימטר מעוקב' }, 'ליטר³': { group: 'cube', size: 1000, one: 'ליטר' }, 'מ״ק': { group: 'cube', size: 1_000_000, one: 'מטר מעוקב' }
};
/** How a unit is shown ("ליטר³" is the cube-group litre, shown as plain "ליטר"). */
const show = (u: string) => u.replace('³', '');

export const clockText = (h: number, m: number) => `${h}:${String(m).padStart(2, '0')}`;
const addMinutes = (h: number, m: number, d: number): [number, number] => {
  const t = (((h % 12) * 60 + m + d) % 720 + 720) % 720;
  return [Math.floor(t / 60) || 12, t % 60];
};
const money = (n: number) => fmt(Math.round(n * 100) / 100);

const gen = makeKitGenerator<MeasureParams>({
  kinds: {
    readClock(p, rand) {
      const step = p.step ?? 30;
      const h = randInt(rand, 1, 12), m = randInt(rand, 0, 60 / step - 1) * step;
      const ans = clockText(h, m);
      // Classic mistakes: next hour once the minute hand passes 6, swapping the hands, reading the minute number as minutes.
      const [nh] = addMinutes(h, 0, 60);
      const [ph] = addMinutes(h, 0, -60);
      const handNum = m / 5;
      return {
        id: `${h}:${m}`, near: `k${h}:${m}`, prompt: 'מה השעה?', speech: 'מה השעה בשעון?', answer: ans,
        mistakes: { hourOff: m >= 30 ? clockText(nh, m) : clockText(ph, m), handsSwapped: m % 5 === 0 && h !== handNum && h * 5 < 60 ? clockText(handNum || 12, (h % 12) * 5) : undefined, minuteNumber: m > 0 && m % 5 === 0 && handNum !== m ? clockText(h, handNum) : undefined },
        distractors: [clockText(h, (m + 30) % 60), clockText(nh, m)], mode: 'choice',
        vars: { h, m, mm: String(m).padStart(2, '0'), handNum: handNum || 12, show: 'clock' }, figure: { type: 'clock', h, m }
      };
    },
    elapsed(p, rand) {
      const step = Math.max(5, p.step ?? 15);
      const h = randInt(rand, 1, 11), m = randInt(rand, 0, 60 / step - 1) * step;
      const d = randInt(rand, 1, Math.floor(150 / step)) * step;
      const [eh, em] = addMinutes(h, m, d);
      const ans = clockText(eh, em);
      const dh = Math.floor(d / 60), dm = d % 60;
      const durText = dh ? `${dh === 1 ? 'שעה' : `${dh} שעות`}${dm ? ` ו-${dm} דקות` : ''}` : `${d} דקות`;
      const text = `התחלנו ב-${clockText(h, m)}, וזה נמשך ${durText}. מתי סיימנו?`;
      return {
        id: `${h}:${m}+${d}`, near: `e${h}:${m},${d}`, prompt: text, speech: text, answer: ans,
        mistakes: { hourOff: clockText(...addMinutes(eh, em, 60)), hourShort: clockText(...addMinutes(eh, em, -60)) }, distractors: [clockText(...addMinutes(eh, em, step)), clockText(...addMinutes(eh, em, -step))],
        mode: 'choice', vars: { h, m, sh: clockText(h, m), d, durText, eh: ans, show: 'timeline' }
      };
    },
    duration(p, rand) {
      const step = Math.max(5, p.step ?? 15);
      const h = randInt(rand, 1, 10), m = randInt(rand, 0, 60 / step - 1) * step;
      const d = randInt(rand, 1, Math.floor(120 / step)) * step;
      const [eh, em] = addMinutes(h, m, d);
      const text = `מ-${clockText(h, m)} עד ${clockText(eh, em)}: כמה דקות עברו?`;
      return {
        id: `${h}:${m}-${d}`, near: `e${h}:${m},${d}`, prompt: text, speech: text, answer: d,
        mistakes: { hundred: eh > h ? (eh * 100 + em) - (h * 100 + m) : undefined, hourOff: d + 60 },
        vars: { h, m, sh: clockText(h, m), d, durText: `${d} דקות`, eh: clockText(eh, em), show: 'timeline' }
      };
    },
    ruler(p, rand) {
      const max = p.ruler ?? 15;
      const half = !!p.half;
      const a = randInt(rand, 0, Math.floor(max / 2)), b = randInt(rand, a + 1, Math.min(max, a + 15));
      const hb = half && rand() < 0.4 ? 0.5 : 0;
      const end = b + hb;
      const ans = fmt(end - a);
      return {
        id: `${a}-${end}`, near: `r${a},${end}`, prompt: 'כמה סנטימטרים אורך העיפרון?', speech: 'כמה סנטימטרים אורך העיפרון?', answer: ans,
        mistakes: { readEnd: a > 0 ? fmt(end) : undefined, countedTicks: fmt(end - a + 1) },
        vars: { a, b: fmt(end), len: ans, show: 'ruler' }, figure: { type: 'ruler', a, b: end, max: Math.min(max, Math.max(10, Math.ceil(end) + 1)) }
      };
    },
    convert(p, rand) {
      const [from, to] = pick(rand, p.pairs ?? ['מ׳>ס״מ']).split('>');
      const f = UNITS[from].size / UNITS[to].size;
      let amount: number, ans: number;
      if (f > 1) {
        amount = p.decimals && rand() < 0.5 ? randInt(rand, 11, 99) / 10 : randInt(rand, 1, from === 'טון' || from === 'ק״מ' ? 20 : 50);
        ans = amount * f;
      } else {
        ans = p.decimals && rand() < 0.5 ? randInt(rand, 11, 99) / 10 : randInt(rand, 1, 50);
        amount = ans / f;
      }
      if (Math.abs(Math.round(ans * 1000) - ans * 1000) > 1e-6 || Math.abs(Math.round(amount * 1000) - amount * 1000) > 1e-6) return null;
      const A = fmt(Math.round(amount * 1000) / 1000), R = fmt(Math.round(ans * 1000) / 1000);
      const factor = f > 1 ? f : 1 / f;
      const expr = `${A} ${show(from)} = ☐ ${show(to)}`;
      return {
        id: `${A}${from}>${to}`, near: `u${A}${from}`, expr, speech: `${A} ${UNITS[from].one} הם כמה ${show(to)}?`, answer: R,
        mistakes: { wrongWay: fmt(Math.round((amount / f) * 1000) / 1000), tenOff: fmt(Math.round(ans * 10 * 1000) / 1000), tenOffDown: fmt(Math.round((ans / 10) * 1000) / 1000) },
        vars: { A, from: show(from), to: show(to), factor: fmt(factor), oneFrom: UNITS[f > 1 ? from : to].one, big: show(f > 1 ? from : to), small: show(f > 1 ? to : from), op: f > 1 ? '×' : '÷', show: 'convert' }
      };
    },
    timeMix(_p, rand) {
      const h = randInt(rand, 1, 5), m = randInt(rand, 1, 11) * 5;
      const ans = h * 60 + m;
      const expr = `${h} שע׳ ו-${m} דק׳ = ☐ דק׳`;
      return {
        id: `${h}h${m}`, near: `t${h},${m}`, expr, speech: `${h === 1 ? 'שעה' : `${h} שעות`} ו-${m} דקות הן כמה דקות?`, answer: ans,
        mistakes: { hundred: h * 100 + m, forgotMinutes: h * 60, concat: Number(`${h}${m}`) !== h * 100 + m ? Number(`${h}${m}`) : undefined },
        vars: { A: `${h}`, from: 'שעות', to: 'דקות', factor: 60, oneFrom: 'שעה', big: 'שעות', small: 'דקות', op: '×', hm: h * 60, mins: m, show: 'convert' }
      };
    },
    compareUnits(p, rand) {
      const [from, to] = pick(rand, p.pairs ?? ['מ׳>ס״מ']).split('>');
      const big = UNITS[from].size > UNITS[to].size ? from : to, small = big === from ? to : from;
      const f = UNITS[big].size / UNITS[small].size;
      const a = randInt(rand, 1, 9);
      const choices = [a * f, a * f + f / 2, a * f - f / 2, (a + 1) * f, Math.max(1, a - 1) * f];
      const b = Math.round(pick(rand, choices));
      if (b <= 0) return null;
      const bigFirst = rand() < 0.5;
      const va = a * f;
      const ans = va === b ? '=' : bigFirst ? (va < b ? '<' : '>') : b < va ? '<' : '>';
      const left = bigFirst ? `${a} ${show(big)}` : `${b} ${show(small)}`, right = bigFirst ? `${b} ${show(small)}` : `${a} ${show(big)}`;
      return {
        id: `${left}|${right}`, near: `q${a}${big},${b}`, expr: `${left} ☐ ${right}`, prompt: 'איזה סימן מתאים?', speech: `${left} או ${right}?`, answer: ans, mode: 'compare',
        vars: { A: String(a), from: show(big), to: show(small), factor: fmt(f), conv: fmt(va), big: show(big), small: show(small), op: '×', oneFrom: UNITS[big].one, show: 'convert' }
      };
    },
    coinsSum(p, rand) {
      const values = p.coins ?? [10, 5, 2, 1];
      const n = randInt(rand, 2, 6);
      const coins = Array.from({ length: n }, () => pick(rand, values)).sort((x, y) => y - x);
      const sum = coins.reduce((s, c) => s + c, 0);
      return {
        id: coins.join(','), near: `m${sum}`, prompt: 'כמה כסף יש כאן, בשקלים?', speech: 'כמה כסף יש כאן?', answer: money(sum),
        mistakes: { counted: coins.length !== sum ? coins.length : undefined, missedOne: money(sum - coins[coins.length - 1]) },
        vars: { coins: coins.join(','), sum: money(sum), show: 'coins' }, figure: { type: 'coins', coins: coins.join(',') }
      };
    },
    change(p, rand) {
      const note = pick(rand, p.notes ?? [20, 50]);
      const price = p.agorot ? randInt(rand, 10, note * 10 - 1) / 10 : randInt(rand, 1, note - 1);
      const ans = money(note - price);
      const text = `קנית משהו ב-${money(price)} ₪ ושילמת ב-${note} ₪. כמה עודף {g:תקבל|תקבלי}?`;
      return {
        id: `${note}-${money(price)}`, near: `c${note},${money(price)}`, prompt: text, speech: text, answer: ans,
        mistakes: { added: money(note + price), offTen: money(note - price - 10 > 0 ? note - price - 10 : note - price + 10) },
        vars: { note, price: money(price), ans: ans, show: 'coins', coins: '' }
      };
    },
    speed(_p, rand) {
      const v = pick(rand, [4, 5, 10, 12, 15, 20, 30, 40, 45, 50, 60, 70, 80, 90, 100, 120]);
      const t = randInt(rand, 2, 6);
      const d = v * t;
      const ask = pick(rand, ['d', 't', 'v'] as const);
      const [noun, move, passed] = pick(rand, [['מכונית', 'נוסעת', 'עברה'], ['רכבת', 'נוסעת', 'עברה'], ['אוטובוס', 'נוסע', 'עבר'], ['רוכב אופניים', 'רוכב', 'עבר'], ['סירה', 'שטה', 'עברה']] as const);
      const text = ask === 'd' ? `${noun} ${move} במהירות ${v} קמ״ש במשך ${t} שעות. כמה ק״מ ${passed}?` : ask === 't' ? `${noun} ${move} ${d} ק״מ במהירות ${v} קמ״ש. כמה שעות זה לוקח?` : `${noun} ${passed} ${d} ק״מ ב-${t} שעות. מה המהירות בקמ״ש?`;
      const ans = ask === 'd' ? d : ask === 't' ? t : v;
      return {
        id: `${ask}|${v}|${t}|${noun}`, near: `v${v},${t}`, prompt: text, speech: text.replace('קמ״ש', 'קילומטר לשעה'), answer: ans,
        mistakes: ask === 'd' ? { addedUp: v + t } : ask === 't' ? { multiplied: d * v } : { multiplied: d * t },
        vars: { v, t, d, show: 'timeline', sh: '0 ק״מ', durText: `${t} × ${v} קמ״ש`, eh: `${d} ק״מ`, h: 0, m: 0 }
      };
    }
  },
  example(skill, ex): ReturnType<Generator['example']> {
    const p = skill.params as unknown as MeasureParams;
    switch (p.learn) {
      case 'ruler': {
        const a = ex.a ?? 0, b = ex.b ?? 7;
        return { vars: { a, b, len: b - a, show: 'ruler', ans: b - a }, prompt: 'כמה סנטימטרים?', expr: '', speech: 'מודדים בסרגל' };
      }
      case 'convert': {
        const A = ex.a ?? 3, f = ex.f ?? 100;
        const units: Record<number, [string, string, string]> = { 100: ['מ׳', 'ס״מ', 'מטר'], 1000: ['ק״ג', 'גרם', 'קילוגרם'], 10: ['ס״מ', 'מ״מ', 'סנטימטר'], 60: ['שעות', 'דקות', 'שעה'], 10000: ['מ״ר', 'סמ״ר', 'מטר רבוע'] };
        const [from, to, one] = units[f] ?? units[100];
        return { vars: { A, from, to, factor: f, oneFrom: one, big: from, small: to, op: '×', show: 'convert', ans: A * f }, expr: `${A} ${from} = ☐ ${to}`, speech: `${A} ${from} הם כמה ${to}?` };
      }
      case 'coins': {
        const coins = [ex.c1 ?? 10, ex.c2 ?? 5, ex.c3 ?? 2].filter(Boolean);
        const sum = coins.reduce((s, c) => s + c, 0);
        return { vars: { coins: coins.join(','), sum, show: 'coins', ans: sum }, prompt: 'כמה כסף?', expr: '', speech: 'סופרים כסף' };
      }
      case 'speed': {
        const v = ex.v ?? 60, t = ex.t ?? 3;
        return { vars: { v, t, d: v * t, sh: '0 ק״מ', durText: `${t} × ${v} קמ״ש`, eh: `${v * t} ק״מ`, show: 'timeline', ans: v * t }, prompt: `${v} קמ״ש במשך ${t} שעות`, expr: '', speech: `${v} קילומטר לשעה, ${t} שעות` };
      }
      case 'timeline': {
        const h = ex.h ?? 3, m = ex.m ?? 15, d = ex.d ?? 45;
        const [eh, em] = addMinutes(h, m, d);
        return { vars: { h, m, sh: clockText(h, m), d, durText: `${d} דקות`, eh: clockText(eh, em), show: 'timeline', ans: clockText(eh, em) }, prompt: `מ-${clockText(h, m)}, עוד ${d} דקות`, expr: '', speech: 'כמה זמן עבר' };
      }
      default: {
        const h = ex.h ?? 3, m = ex.m ?? 0;
        return { vars: { h, m, mm: String(m).padStart(2, '0'), handNum: m / 5 || 12, show: 'clock', ans: clockText(h, m) }, prompt: 'מה השעה?', expr: '', speech: 'קוראים שעון' };
      }
    }
  }
});

generators.register('measure', gen);
