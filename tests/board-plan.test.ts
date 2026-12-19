import { describe, expect, it } from 'vitest';
import { buildPlan, needsBoard, parseExercise, parseStep } from '@/learn/board/plan';

const plan = (expr: string) => {
  const ex = parseExercise(expr);
  if (!ex) throw new Error('no parse ' + expr);
  const p = buildPlan(ex);
  if (!p) throw new Error('no plan ' + expr);
  return p;
};
const lineValue = (digits: string[]) => digits.join('');

describe('solving board plan', () => {
  it('parses exercises and steps', () => {
    expect(parseExercise('7169 − 5989 = ☐')).toEqual({ a: '7169', b: '5989', op: '−' });
    expect(parseExercise('1,200 + 34 = ☐')).toEqual({ a: '1200', b: '34', op: '+' });
    expect(parseExercise('☐ + 4 = 9')).toBeNull();
    expect(parseExercise(undefined)).toBeNull();
    expect(parseStep('12 × 3 = 36')).toMatchObject({ a: '12', b: '3', op: '×', r: '36' });
  });

  it('subtraction with borrowing', () => {
    const p = plan('7169 − 5989 = ☐');
    expect(p.kind).toBe('column');
    expect(p.result).toBe('1180');
    expect(lineValue(p.lines[0].digits).replace(/^0+/, '')).toBe('1180');
    expect(p.borrow?.needs.some(Boolean)).toBe(true);
  });

  it('addition with carries', () => {
    const p = plan('4867 + 2958 = ☐');
    expect(p.result).toBe('7825');
    expect(p.lines[0].carryFor.filter((c) => c).length).toBeGreaterThan(0);
  });

  it('decimals line up on the point', () => {
    const p = plan('3.5 + 12.75 = ☐');
    expect(p.point).toBe(2);
    expect(p.result).toBe('16.25');
    expect(plan('10 − 0.25 = ☐').result).toBe('9.75');
  });

  it('long multiplication has partial rows and a sum', () => {
    const p = plan('234 × 56 = ☐');
    expect(p.kind).toBe('mul');
    expect(p.result).toBe(String(234 * 56));
    expect(p.lines.length).toBe(3);
    expect(plan('1.2 × 3.4 = ☐').result).toBe('4.08');
  });

  it('division falls back to one answer line', () => {
    const p = plan('144 ÷ 12 = ☐');
    expect(p.kind).toBe('line');
    expect(p.result).toBe('12');
  });

  it('opens by itself only for big numbers', () => {
    const rule = { minDigits: 3, mulMinDigits: 3 };
    expect(needsBoard(parseExercise('7169 − 5989 = ☐')!, rule)).toBe(true);
    expect(needsBoard(parseExercise('12 + 7 = ☐')!, rule)).toBe(false);
    expect(needsBoard(parseExercise('23 × 4 = ☐')!, rule)).toBe(true);
    expect(needsBoard(parseExercise('7 × 8 = ☐')!, rule)).toBe(false);
  });
});
