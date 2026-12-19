/**
 * The solving board's maths, kept apart from the screen so it can be tested.
 * A plan says what goes in every box, in the order the child fills it (right to left),
 * and what the companion says about each box.
 */

export type Op = '+' | '−' | '×' | '÷';

export interface Exercise {
  a: string;
  b: string;
  op: Op;
}

/** One line of boxes the child fills, right to left. */
export interface WorkLine {
  /** Expected digit per column ('' = no box), aligned to the board's width. */
  digits: string[];
  /** Columns already written for the child (shift zeros in long multiplication). */
  given: boolean[];
  /** Small carried digits above each column while this line is worked on (filled as the child goes). */
  carryFor: (string | null)[];
  /** Companion line per column. */
  hint: (string | null)[];
}

export interface Plan {
  kind: 'column' | 'mul' | 'line';
  ex: Exercise;
  width: number;
  /** Digits after the point on the board (0 = whole numbers). */
  point: number;
  top: string[];
  bottom: string[];
  lines: WorkLine[];
  /** Subtraction: the borrows, column by column (filled in as the child borrows). */
  borrow?: BorrowPlan;
  /** The answer as it is typed into the question. */
  result: string;
  /** Multiplication with decimals: the point is placed after the digits are found. */
  pointNote?: string;
}

export interface BorrowPlan {
  /** Columns (index from the left) that need a borrow before their digit. */
  needs: boolean[];
  /** For each needing column, the column it borrows from. */
  from: number[];
}

const PLACE = ['אחדות', 'עשרות', 'מאות', 'אלפים', 'עשרות אלפים', 'מאות אלפים', 'מיליונים'];
const DEC = ['עשיריות', 'מאיות', 'אלפיות'];

/** Reads "8435 − 3932 = ☐" (or with decimals). Anything else is not a board exercise. */
export function parseExercise(expr: string | undefined): Exercise | null {
  if (!expr) return null;
  const m = /^\s*(\d+(?:\.\d+)?)\s*([+−×÷-])\s*(\d+(?:\.\d+)?)\s*=\s*☐\s*$/.exec(expr.replace(/,/g, ''));
  if (!m) return null;
  const op = (m[2] === '-' ? '−' : m[2]) as Op;
  return { a: m[1], b: m[3], op };
}

/** Reads a word problem's solving step "47 + 37 = 84". */
export function parseStep(step: string): (Exercise & { r: string }) | null {
  const m = /^\s*(\d+(?:\.\d+)?)\s*([+−×÷])\s*(\d+(?:\.\d+)?)\s*=\s*(\d+(?:\.\d+)?)\s*$/.exec(step.replace(/,/g, ''));
  return m ? { a: m[1], op: m[2] as Op, b: m[3], r: m[4] } : null;
}

const places = (s: string) => (s.includes('.') ? s.split('.')[1].length : 0);
const units = (s: string, p: number) => BigInt(s.replace('.', '') + '0'.repeat(p - places(s)));
const show = (n: bigint, p: number) => {
  const neg = n < 0n;
  let t = (neg ? -n : n).toString();
  if (p > 0) {
    t = t.padStart(p + 1, '0');
    t = `${t.slice(0, -p)}.${t.slice(-p)}`.replace(/0+$/, '').replace(/\.$/, '');
  }
  return (neg ? '-' : '') + t;
};

function placeName(colFromRight: number, point: number): string {
  if (colFromRight < point) return DEC[point - 1 - colFromRight] ?? 'ספרה';
  return PLACE[colFromRight - point] ?? 'ספרה';
}

/** Builds the board for an exercise, or null when the board can't lay it out (e.g. a negative result). */
export function buildPlan(ex: Exercise): Plan | null {
  if (ex.op === '+' || ex.op === '−') return columnPlan(ex);
  if (ex.op === '×') return mulPlan(ex);
  return linePlan(ex);
}

function columnPlan(ex: Exercise): Plan | null {
  const p = Math.max(places(ex.a), places(ex.b));
  const A = units(ex.a, p), B = units(ex.b, p);
  const R = ex.op === '+' ? A + B : A - B;
  if (R < 0n) return null;
  const sa = A.toString(), sb = B.toString(), sr = R.toString();
  const width = Math.max(sa.length, sb.length, sr.length, p + 1);
  const pad = (s: string) => s.padStart(width, ' ').split('').map((c) => (c === ' ' ? '' : c));
  const top = pad(sa.padStart(p + 1, '0')), bottom = pad(sb.padStart(p + 1, '0'));
  // The answer keeps zeros down to the point (0.5, not .5), and no other leading zeros.
  const res = pad(sr.padStart(p + 1, '0'));
  const digits = res;
  const hint: (string | null)[] = Array(width).fill(null);
  const carryFor: (string | null)[] = Array(width).fill(null);
  const needs = Array(width).fill(false), from = Array(width).fill(-1);
  const cur = top.map((d) => (d === '' ? 0 : Number(d)));
  let carry = 0;
  for (let i = width - 1; i >= 0; i--) {
    const t = cur[i], b = bottom[i] === '' ? 0 : Number(bottom[i]);
    const name = placeName(width - 1 - i, p);
    if (ex.op === '+') {
      hint[i] = `טור ה${name}: ${t} ועוד ${b}${carry ? ' ועוד 1 שהעברנו' : ''}. כמה יוצא?`;
      const s = t + b + carry;
      carry = s >= 10 ? 1 : 0;
      if (carry && i > 0) carryFor[i - 1] = '1';
    } else {
      if (t < b) {
        needs[i] = true;
        let j = i - 1;
        while (j >= 0 && cur[j] === 0) j--;
        from[i] = j;
        if (j >= 0) {
          cur[j]--;
          for (let k = j + 1; k < i; k++) cur[k] = 9;
        }
        hint[i] = `טור ה${name}: ${t + 10} פחות ${b}. כמה יוצא?`;
      } else hint[i] = `טור ה${name}: ${t} פחות ${b}. כמה יוצא?`;
    }
  }
  return {
    kind: 'column',
    ex,
    width,
    point: p,
    top,
    bottom,
    lines: [{ digits, given: Array(width).fill(false), carryFor, hint }],
    borrow: ex.op === '−' ? { needs, from } : undefined,
    result: show(R, p)
  };
}

function mulPlan(ex: Exercise): Plan | null {
  const pa = places(ex.a), pb = places(ex.b);
  const A = BigInt(ex.a.replace('.', '')), B = BigInt(ex.b.replace('.', ''));
  const R = A * B;
  const sa = A.toString(), sb = B.toString(), sr = R.toString();
  if (sb.length > 3) return linePlan(ex);
  const partials = sb.split('').reverse().map((d, j) => ({ d: Number(d), j, v: A * BigInt(d) * 10n ** BigInt(j) }));
  const width = Math.max(sa.length, sb.length, sr.length, ...partials.map((x) => x.v.toString().length)) + 0;
  const pad = (s: string) => s.padStart(width, ' ').split('').map((c) => (c === ' ' ? '' : c));
  const lines: WorkLine[] = [];
  const aDigits = sa.split('').map(Number);
  for (const part of partials) {
    const raw = (A * BigInt(part.d)).toString();
    const digits = pad(raw + '0'.repeat(part.j));
    const given = digits.map((_, i) => i >= width - part.j);
    const hint: (string | null)[] = Array(width).fill(null);
    const carryFor: (string | null)[] = Array(width).fill(null);
    let carry = 0;
    for (let k = aDigits.length - 1, col = width - 1 - part.j; col >= 0; k--, col--) {
      if (k >= 0) {
        const prod = aDigits[k] * part.d + carry;
        hint[col] = `${part.d} × ${aDigits[k]}${carry ? ` ועוד ${carry} שהעברנו` : ''} = ? כותבים את ספרת האחדות.`;
        carry = Math.floor(prod / 10);
        if (carry && col > 0) carryFor[col - 1] = String(carry);
      } else if (carry) {
        hint[col] = `נשאר ${carry} שהעברנו: כותבים אותו.`;
        carry = 0;
      }
    }
    lines.push({ digits, given, carryFor, hint });
  }
  if (partials.length > 1) {
    const digits = pad(sr);
    const hint: (string | null)[] = Array(width).fill(null);
    const carryFor: (string | null)[] = Array(width).fill(null);
    let carry = 0;
    for (let col = width - 1; col >= 0; col--) {
      const vals = partials.map((x) => {
        const s = x.v.toString().padStart(width, '0');
        return Number(s[col]);
      });
      const sum = vals.reduce((s, v) => s + v, 0) + carry;
      hint[col] = `מחברים את הטור: ${vals.join(' + ')}${carry ? ` + ${carry}` : ''}. כמה יוצא?`;
      carry = Math.floor(sum / 10);
      if (carry && col > 0) carryFor[col - 1] = String(carry);
    }
    lines.push({ digits, given: Array(width).fill(false), carryFor, hint });
  }
  const point = pa + pb;
  return {
    kind: 'mul',
    ex,
    width,
    point: 0,
    top: pad(sa),
    bottom: pad(sb),
    lines,
    result: show(R, point),
    pointNote: point ? `בתרגיל יש ${point} ספרות אחרי הנקודה, אז גם בתשובה: ${show(R, point)}` : undefined
  };
}

/** Division (and anything too long for columns): one line where the child writes the result. */
function linePlan(ex: Exercise): Plan | null {
  const a = Number(ex.a), b = Number(ex.b);
  let r: number;
  if (ex.op === '÷') {
    if (b === 0) return null;
    r = a / b;
  } else r = ex.op === '×' ? a * b : ex.op === '+' ? a + b : a - b;
  if (!Number.isFinite(r) || r < 0) return null;
  const result = String(Math.round(r * 1000) / 1000);
  const digits = result.replace('.', '').split('');
  return {
    kind: 'line',
    ex,
    width: digits.length,
    point: places(result),
    top: [],
    bottom: [],
    lines: [{ digits, given: digits.map(() => false), carryFor: digits.map(() => null), hint: digits.map(() => (ex.op === '÷' ? `${ex.a} ÷ ${ex.b}: כמה פעמים ${ex.b} נכנס ב-${ex.a}? (בדיקה: התשובה × ${ex.b} = ${ex.a})` : `${ex.a} ${ex.op} ${ex.b} = ?`)) }],
    result
  };
}

/** Big numbers open the board by itself (the rule's numbers live in learnRules.board). */
export function needsBoard(ex: Exercise, rule: { minDigits: number; mulMinDigits: number }): boolean {
  const len = (s: string) => s.replace('.', '').length;
  if (ex.op === '×') return len(ex.a) + len(ex.b) >= rule.mulMinDigits;
  if (ex.op === '÷') return false;
  return Math.max(len(ex.a), len(ex.b)) >= rule.minDigits;
}
