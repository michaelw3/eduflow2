import { generators } from './registry';
import { randInt } from './random';
import { makeKitGenerator, pick } from './kit';
import { evalFormula, showFormula } from './formula';
import type { Generator } from '../types';

/**
 * Word problems written entirely in content packs. A template is a story with number slots,
 * the steps that solve it (each a formula over the slots and earlier steps s1, s2...),
 * conditions it must meet, and formulas for typical mistakes. Adding a story = adding JSON.
 *
 * Text placeholders: {a} {b}... numbers, {who} a character, {s:masc|fem} words that follow the
 * character's gender, and any list in `pick` ({thing}).
 */
export interface StoryTemplate {
  id: string;
  text: string;
  /** A range [lo, hi] or a list to choose from ({ "of": [20, 50, 100] }). */
  slots: Record<string, [number, number] | { of: number[] }>;
  /** Numbers worked out from the slots before the story is told (e.g. "c": "a * b"). */
  let?: Record<string, string>;
  /** Slots that keep their range when the skill scales numbers up. */
  fixed?: string[];
  steps: string[];
  /** Conditions such as "s2 > 0"; integers are required for every step automatically. */
  need?: string[];
  mistakes?: Record<string, string>;
  /** A short plan for hint 3, with the same placeholders. */
  plan: string;
  pick?: Record<string, string[]>;
}

export interface StoryParams {
  templates: StoryTemplate[];
  /** Multiplies slot ranges (except fixed ones). */
  scale?: number;
  people: [string, 'm' | 'f'][];
}

function fillText(t: string, nums: Record<string, number>, who: string, g: 'm' | 'f', picks: Record<string, string>): string {
  return t
    .replace(/\{s:([^|}]*)\|([^}]*)\}/g, (_, m, f) => (g === 'm' ? m : f))
    .replace(/\{who\}/g, who)
    .replace(/\{(\w+)\}/g, (all, k) => (k in nums ? String(nums[k]) : k in picks ? picks[k] : all));
}

function draw(p: StoryParams, t: StoryTemplate, rand: () => number) {
  const k = p.scale ?? 1;
  const nums: Record<string, number> = {};
  for (const [name, spec] of Object.entries(t.slots)) {
    if (!Array.isArray(spec)) {
      nums[name] = pick(rand, spec.of);
      continue;
    }
    const f = t.fixed?.includes(name) ? 1 : k;
    nums[name] = randInt(rand, Math.round(spec[0] * f), Math.round(spec[1] * f));
  }
  for (const [name, f] of Object.entries(t.let ?? {})) nums[name] = evalFormula(f, nums);
  const vals: Record<string, number> = { ...nums };
  for (let i = 0; i < t.steps.length; i++) {
    const v = evalFormula(t.steps[i], vals);
    if (!Number.isInteger(v) || v < 0) return null;
    vals[`s${i + 1}`] = v;
  }
  for (const c of t.need ?? []) if (!evalFormula(c, vals)) return null;
  return { nums, vals };
}

const gen = makeKitGenerator<StoryParams>({
  kinds: {
    story(p, rand) {
      const t = pick(rand, p.templates);
      const d = draw(p, t, rand);
      if (!d) return null;
      const [who, g] = pick(rand, p.people);
      const picks = Object.fromEntries(Object.entries(t.pick ?? {}).map(([k, list]) => [k, pick(rand, list)]));
      const text = fillText(t.text, d.nums, who, g, picks);
      const ans = d.vals[`s${t.steps.length}`];
      const mistakes: Record<string, number | undefined> = {};
      for (const [id, f] of Object.entries(t.mistakes ?? {})) {
        const v = evalFormula(f, d.vals);
        mistakes[id] = Number.isInteger(v) && v >= 0 && v !== ans ? v : undefined;
      }
      const shown = t.steps.map((s, i) => `${showFormula(s, d.vals)} = ${d.vals[`s${i + 1}`]}`);
      const numsKey = Object.values(d.nums).join(',');
      return {
        id: `${t.id}|${numsKey}|${Object.values(picks).join(',')}`, near: `${t.id}|${numsKey}`, prompt: text, speech: text, answer: ans, mistakes,
        vars: { plan: fillText(t.plan, d.nums, who, g, picks), steps: shown.join(', ואז '), stepList: shown.join('|'), first: shown[0], who, ...d.nums }
      };
    }
  },
  example(skill, ex): ReturnType<Generator['example']> {
    const p = skill.params as unknown as StoryParams;
    const t = p.templates[(ex.t ?? 0) % p.templates.length];
    const seedRand = (() => { let s = (ex.seed ?? 1) * 9301 + 49297; return () => ((s = (s * 9301 + 49297) % 233280) / 233280); })();
    let d = null;
    for (let i = 0; i < 200 && !d; i++) d = draw(p, t, seedRand);
    if (!d) throw new Error(`story ${t.id}: no example found`);
    const [who, g] = p.people[(ex.seed ?? 0) % p.people.length];
    const picks = Object.fromEntries(Object.entries(t.pick ?? {}).map(([k, list]) => [k, list[0]]));
    const shown = t.steps.map((s, i) => `${showFormula(s, d!.vals)} = ${d!.vals[`s${i + 1}`]}`);
    const text = fillText(t.text, d.nums, who, g, picks);
    return { vars: { plan: fillText(t.plan, d.nums, who, g, picks), steps: shown.join(', ואז '), stepList: shown.join('|'), first: shown[0], who, ans: d.vals[`s${t.steps.length}`], ...d.nums }, prompt: text, expr: '', speech: text };
  }
});

generators.register('story', gen);
