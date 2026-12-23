import '@/wardrobe';
import '@/shop/catalog';
import { describe, expect, it } from 'vitest';
import './learn-helpers';
import { learnCatalog } from '@/learn/catalog';
import { generators } from '@/learn/generators/registry';
import '@/learn/widgets';
import '@/learn/figures';
import { widgets } from '@/learn/widgets/registry';
import { figures } from '@/learn/figures/registry';
import { fillVars, hintsFor } from '@/learn/engine/session';
import { seeded } from '@/learn/generators/random';
import { valueOf } from '@/learn/generators/kit';
import type { Question, Skill } from '@/learn/types';

/**
 * Checks that hold for every topic and every skill, whatever the subject.
 * A new pack is covered by these tests without writing new ones.
 */

const topics = learnCatalog.topics().filter((t) => learnCatalog.skills(t.id).length > 0);
const unfilled = (t: string, vars: Record<string, unknown>) =>
  fillVars(t.replace(/\{[gc]:[^}]*\}/g, '').replace(/\{(name|me)\}/g, ''), vars as Record<string, string | number>);

/** Evaluates "12 + 3 × (4 − 1)" (the signs the app shows). Returns null for anything else. */
export function evalExpr(s: string): number | null {
  // "3/4" is one number (a fraction), so it gets brackets before "÷" becomes "/".
  const src = s.replace(/,/g, '').replace(/(\d+(?:\.\d+)?)\/(\d+)/g, '($1/$2)').replace(/−/g, '-').replace(/×/g, '*').replace(/÷/g, '/').trim();
  if (!/^[\d\s.+\-*/()]+$/.test(src)) return null;
  // Only digits, signs and brackets reach here, so this is safe to evaluate.
  const v = Function(`"use strict"; return (${src});`)() as number;
  return Number.isFinite(v) ? Math.round(v * 1e9) / 1e9 : null;
}

/** For "a op b = ☐" style questions: puts the answer in the box and checks both sides match. */
function checkArithmetic(q: Question): boolean | null {
  if (!q.expr || !q.expr.includes('=') || q.expr.includes('ש׳')) return null;
  const [l, r] = q.expr.split('=');
  if (q.answerMode === 'yesno') {
    const mixed = (side: string) => side.replace(/(\d+) (\d+)\/(\d+)/g, '($1 + $2/$3)');
    const lv = evalExpr(mixed(l)), rv = evalExpr(mixed(r));
    if (lv === null || rv === null) return null;
    return (lv === rv) === (q.answer === 'yes');
  }
  const v = valueOf(q.answer);
  if (v === null) return null;
  const put = (side: string) => side.replace(/(\d+) (\d+)\/(\d+)/g, '($1 + $2/$3)').replace('☐', Number.isInteger(v) ? String(v) : `(${v})`);
  const lv = evalExpr(put(l)), rv = evalExpr(put(r));
  if (lv === null || rv === null) return null;
  return lv === rv;
}

function sample(skill: Skill, n: number, seed: number): Question[] {
  const rand = seeded(seed);
  const kinds = Object.keys(skill.kinds);
  const out: Question[] = [];
  for (let i = 0; i < n; i++) {
    const q = generators.require(skill.generator).make(skill, kinds[i % kinds.length], { rand, seen: () => false, nearSeen: () => false });
    if (q) out.push(q);
  }
  return out;
}

describe.each(topics.map((t) => [t.name, t.id] as const))('topic %s', (_name, topicId) => {
  const skills = learnCatalog.skills(topicId);

  it('has no grade gaps of more than half a grade', () => {
    for (let i = 1; i < skills.length; i++) expect(skills[i].grade - skills[i - 1].grade, skills[i].id).toBeLessThanOrEqual(0.5);
  });

  it.each(skills.map((s) => [s.id, s] as const))('%s: 200+ different questions, all well formed', (_id, s) => {
    const keys = new Set(generators.require(s.generator).enumerate(s));
    expect(keys.size, 'unique questions').toBeGreaterThanOrEqual(200);

    const qs = sample(s, 400, 11);
    const kindsMade = new Set(qs.map((q) => q.kind));
    for (const k of Object.keys(s.kinds)) expect(kindsMade.has(k), `kind ${k} never made`).toBe(true);
    for (const q of qs) {
      const text = [q.expr, q.prompt, q.speech, q.answer, ...(q.options ?? [])].join(' ');
      expect(text, q.key).not.toMatch(/NaN|undefined|Infinity|\{\w+\}/);
      expect(q.answer.length, q.key).toBeGreaterThan(0);
      expect(q.expr || q.prompt, q.key).toBeTruthy();
      if (q.widget) expect(widgets.has(q.widget), `${q.key} widget ${q.widget}`).toBe(true);
      if (q.figure) expect(figures.has(q.figure.type), `${q.key} figure ${q.figure.type}`).toBe(true);
      if (q.answerMode === 'yesno') expect(['yes', 'no']).toContain(q.answer);
      if (q.answerMode === 'compare') expect(['<', '>', '=']).toContain(q.answer);
      if (q.answerMode === 'choice') {
        expect(q.options, q.key).toBeDefined();
        expect(q.options!.length, q.key).toBeGreaterThanOrEqual(3);
        expect(q.options, q.key).toContain(q.answer);
        expect(new Set(q.options).size, q.key).toBe(q.options!.length);
        const values = q.options!.map(valueOf).filter((v) => v !== null);
        expect(new Set(values).size, `${q.key}: two options are worth the same`).toBe(values.length);
      }
      if (q.answerMode === 'pad') expect(q.answer, q.key).toMatch(/^\d+(\.\d+)?$/);
      expect(checkArithmetic(q), `${q.key}: ${q.expr} → ${q.answer}`).not.toBe(false);
      for (const h of hintsFor(s, q)) expect(unfilled(h, q.vars), `${q.key} hint: ${h}`).not.toMatch(/\{\w+\}/);
      for (const id of Object.values(q.mistakeOf)) {
        const line = s.mistakes[id];
        if (line) expect(unfilled(line, q.vars), `${q.key} mistake ${id}`).not.toMatch(/\{\w+\}/);
      }
    }
  });

  it('every Learn example fills its lines', () => {
    for (const s of skills) {
      const gen = generators.require(s.generator);
      for (const ex of s.learn.examples) {
        const e = gen.example(s, ex);
        expect(e.expr || e.prompt, s.id).toBeTruthy();
        expect(String(e.vars.ans ?? ''), s.id).not.toBe('');
        for (const line of Object.values(s.learn.lines)) expect(unfilled(line, e.vars), `${s.id}: ${line}`).not.toMatch(/\{\w+\}/);
      }
    }
  });
});

describe('expression checker', () => {
  it('evaluates the signs the app shows', () => {
    expect(evalExpr('3 + 4 × 2')).toBe(11);
    expect(evalExpr('( 3 + 4 ) × 2')).toBe(14);
    expect(evalExpr('12,000 ÷ 4 − 1')).toBe(2999);
    expect(evalExpr('0.1 + 0.2')).toBe(0.3);
    expect(evalExpr('3/5 ÷ 3/5')).toBe(1);
    expect(evalExpr('שלוש')).toBeNull();
  });
});
