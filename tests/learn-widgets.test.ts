import '@/wardrobe';
import '@/shop/catalog';
import { describe, expect, it } from 'vitest';
import './learn-helpers';
import '@/learn/widgets';
import { widgets } from '@/learn/widgets/registry';
import { requestedWidgets, learnCatalog } from '@/learn/catalog';
import { generators } from '@/learn/generators/registry';
import { planColumns } from '@/learn/widgets/Column';

describe('learn pictures', () => {
  it('every widget a skill asks for is registered', () => {
    expect(requestedWidgets.size).toBeGreaterThan(0);
    for (const id of requestedWidgets) expect(widgets.has(id), `missing widget ${id}`).toBe(true);
  });

  it('every skill has a Learn example with an expression and an answer', () => {
    for (const s of learnCatalog.skills()) {
      const gen = generators.require(s.generator);
      for (const ex of s.learn.examples) {
        const e = gen.example(s, ex);
        if (e.expr) expect(e.expr, s.id).toContain('☐');
        else expect(e.prompt, s.id).toBeTruthy();
        expect(String(e.vars.ans ?? ''), s.id).not.toBe('');
        for (const line of Object.values(s.learn.lines)) expect(line.replace(/\{(\w+)\}/g, (m, k) => (k in e.vars ? '' : m))).not.toMatch(/\{\w+\}/);
      }
    }
  });

  it('column plans add and subtract correctly, with carries and borrows', () => {
    const check = (op: '+' | '-', a: number, b: number) => {
      const p = planColumns(op, a, b);
      const value = p.out.reduce((sum, d, i) => sum + d * 10 ** i, 0);
      expect(value).toBe(op === '+' ? a + b : a - b);
      return p;
    };
    expect(check('+', 345, 278).restAt).toBe(1);
    expect(check('+', 300, 400).restAt).toBeNull();
    expect(check('-', 704, 259).restAt).toBe(1);
    expect(check('-', 6032, 2785).cols).toBe(4);
    expect(check('-', 8150, 3678).restAt).toBe(1);
    check('+', 9999, 1);
    check('-', 1000, 1);
  });
});
