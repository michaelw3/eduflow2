import { describe, expect, it } from 'vitest';
import { newId } from '@/core/ids';
import { hashPassword, makeGrownUpQuestion, passwordProblem, verifyPassword } from '@/core/auth/password';
import { fill, pickLine, suggestedGrade } from '@/i18n/text';
import { currentStreak, weekStrip } from '@/core/habits';
import { dayKey } from '@/core/clock';
import { Registry } from '@/core/registry';
import { shade } from '@/companion/color';

describe('ids', () => {
  it('are unique and sort by creation order', () => {
    const ids = Array.from({ length: 2000 }, () => newId());
    expect(new Set(ids).size).toBe(ids.length);
    expect([...ids].sort()).toEqual(ids);
    expect(ids[0]).toHaveLength(26);
  });
});

describe('parent password', () => {
  it('verifies only the right password and never stores it', async () => {
    const h = await hashPassword('1234', 1000);
    expect(JSON.stringify(h)).not.toContain('1234');
    expect(await verifyPassword('1234', h)).toBe(true);
    expect(await verifyPassword('1235', h)).toBe(false);
  });
  it('checks length and confirmation', () => {
    expect(passwordProblem('12', '12')).toBe('short');
    expect(passwordProblem('1234', '1243')).toBe('mismatch');
    expect(passwordProblem('1234', '1234')).toBeNull();
  });
  it('makes grown-up questions with correct answers', () => {
    for (let i = 0; i < 50; i++) {
      const q = makeGrownUpQuestion();
      const [ab, c] = q.text.split(' + ');
      const [a, b] = ab.split(' × ').map(Number);
      expect(a * b + Number(c)).toBe(q.answer);
    }
  });
});

describe('Hebrew text', () => {
  it('fills names and gender forms', () => {
    const line = 'היי {name}, מוכנ{g:|ה}? {me} {c:מוכן|מוכנה} גם.';
    expect(fill(line, { name: 'נועה', addressing: 'f', me: 'זיק', creature: 'f' })).toBe('היי נועה, מוכנה? זיק מוכנה גם.');
    expect(fill(line, { name: 'דן', addressing: 'm', me: 'טופי', creature: 'm' })).toBe('היי דן, מוכן? טופי מוכן גם.');
  });
  it('does not repeat the last line', () => {
    for (let i = 0; i < 30; i++) expect(pickLine(['a', 'b'], 'a')).toBe('b');
  });
  it('suggests a grade from age', () => {
    expect(suggestedGrade(6)).toBe(1);
    expect(suggestedGrade(11)).toBe(6);
    expect(suggestedGrade(14)).toBe(9);
  });
});

describe('habits', () => {
  const day = (y: number, m: number, d: number) => new Date(y, m - 1, d, 12).getTime();
  it('counts a streak that is still alive today', () => {
    const days = new Set([day(2026, 12, 16), day(2026, 12, 17), day(2026, 12, 18)].map((t) => dayKey(t)));
    expect(currentStreak(days, day(2026, 12, 19))).toBe(3);
    expect(currentStreak(days, day(2026, 12, 18))).toBe(3);
    expect(currentStreak(days, day(2026, 12, 20))).toBe(0);
  });
  it('builds a Sunday-first week', () => {
    const w = weekStrip(new Set(), day(2026, 12, 19)); // a Saturday
    expect(w[0].letter).toBe('א');
    expect(w[6].isToday).toBe(true);
  });
});

describe('registry and colors', () => {
  it('refuses duplicates', () => {
    const r = new Registry<number>('test');
    r.register('a', 1);
    expect(() => r.register('a', 2)).toThrow();
    expect(r.require('a')).toBe(1);
  });
  it('shades colors', () => {
    expect(shade('#808080', -0.5)).toBe('#404040');
    expect(shade('#000000', 1)).toBe('#ffffff');
  });
});
