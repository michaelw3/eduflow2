import { describe, expect, it } from 'vitest';
import { freshProgress, simulateMission } from './learn-helpers';
import { learnCatalog } from '@/learn/catalog';
import { generators } from '@/learn/generators/registry';
import { fillVars } from '@/learn/engine/session';
import { LearnSession } from '@/learn/engine/session';
import { seeded } from '@/learn/generators/random';
import { topicAccess } from '@/learn/engine/planner';
import { newTopicState } from '@/learn/engine/model';
import { learnRules as R } from '@/learn/engine/rules';
import { arithVars } from '@/learn/generators/arith';

const DAY = 86_400_000;

describe('math content', () => {
  const skills = learnCatalog.skills('addsub');

  it('covers grades 1-4 with no gaps of more than half a grade', () => {
    expect(skills.length).toBeGreaterThanOrEqual(15);
    expect(skills[0].grade).toBeLessThanOrEqual(1);
    expect(skills[skills.length - 1].grade).toBeGreaterThanOrEqual(4);
    for (let i = 1; i < skills.length; i++) expect(skills[i].grade - skills[i - 1].grade).toBeLessThanOrEqual(0.5);
  });

  it('gives every skill at least 200 different questions', () => {
    for (const s of skills) {
      const keys = new Set(generators.require(s.generator).enumerate(s));
      expect(keys.size, s.id).toBeGreaterThanOrEqual(200);
    }
  });

  it('generates only correct questions', () => {
    const rand = seeded(3);
    for (const s of skills) {
      for (let i = 0; i < 300; i++) {
        const kind = Object.keys(s.kinds)[i % Object.keys(s.kinds).length];
        const q = generators.require(s.generator).make(s, kind, { rand, seen: () => false, nearSeen: () => false });
        if (!q) continue;
        const { a, b } = q.vars as { a: number; b: number };
        const op = (s.params as { op: string }).op;
        const ans = op === '+' ? a + b : a - b;
        if (q.kind === 'result' || q.kind === 'word') expect(Number(q.answer)).toBe(ans);
        if (q.kind === 'missing') expect(Number(q.answer)).toBe(b);
        if (q.options) {
          expect(q.options).toContain(q.answer);
          expect(new Set(q.options).size).toBe(4);
          expect(q.options.every((o) => Number(o) >= 0)).toBe(true);
        }
        expect(ans).toBeGreaterThanOrEqual(0);
      }
    }
  });

  it('fills every hint, Learn line and mistake line with real values', () => {
    for (const s of skills) {
      const op = (s.params as { op: '+' | '-' }).op;
      for (const ex of s.learn.examples) {
        const vars = { ...arithVars(op, ex.a, ex.b), sign: op === '+' ? 'ועוד' : 'פחות' };
        for (const t of [...s.hints, ...Object.values(s.learn.lines), ...Object.values(s.mistakes)]) {
          expect(fillVars(t.replace(/\{g:[^}]*\}/g, ''), vars), `${s.id}: ${t}`).not.toMatch(/\{\w+\}/);
        }
      }
    }
  });
});

describe('learning engine', () => {
  it('a strong 6th grader never sees early skills and reaches grade 4 work fast', () => {
    const clock = { t: Date.UTC(2026, 0, 5, 15) };
    const log = simulateMission({ ability: 6, grade: 6, secondsPerAnswer: 8 }, freshProgress(), { clock, seed: 2 });
    expect(Math.min(...log.asked.map((a) => a.grade))).toBeGreaterThanOrEqual(3);
    const firstMinutes = log.asked.filter((a) => a.t - log.asked[0].t <= 3 * 60_000);
    expect(firstMinutes.some((a) => a.grade >= 4)).toBe(true);
  });

  it('a struggling 3rd grader is stepped down within 4 answers', () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      const clock = { t: Date.UTC(2026, 0, 5, 15) };
      const log = simulateMission({ ability: 1.4, grade: 3 }, freshProgress(), { clock, seed, minutes: 3 });
      expect(log.levels[3], `seed ${seed}`).toBeLessThan(2.5);
    }
  });

  it('settles near the child’s real level and keeps success around the target', () => {
    for (const ability of [1.6, 2.4, 3.3]) {
      const progress = freshProgress();
      const clock = { t: Date.UTC(2026, 0, 5, 15) };
      let right = 0;
      let total = 0;
      for (let day = 0; day < 5; day++) {
        const log = simulateMission({ ability, grade: Math.round(ability) }, progress, { clock, seed: day + 1 });
        for (const a of log.asked.filter((x) => x.phase !== 'placement')) {
          total++;
          if (a.correct) right++;
        }
        clock.t += DAY;
      }
      const level = progress.topics.addsub.level;
      expect(Math.abs(level - ability), `ability ${ability} -> ${level.toFixed(2)}`).toBeLessThan(0.8);
      expect(right / total, `ability ${ability}`).toBeGreaterThan(0.6);
      expect(right / total, `ability ${ability}`).toBeLessThan(0.97);
    }
  });

  it('never repeats a question inside 30 days of daily missions', () => {
    for (const ability of [1.2, 2.1, 3.0, 4.2]) {
      const progress = freshProgress();
      const clock = { t: Date.UTC(2026, 0, 5, 15) };
      const lastSeen = new Map<string, number>();
      for (let day = 0; day < 30; day++) {
        const log = simulateMission({ ability, grade: Math.max(1, Math.round(ability)) }, progress, { clock, seed: 100 + day });
        for (const a of log.asked) {
          const prev = lastSeen.get(a.key);
          if (prev !== undefined) expect(a.t - prev, `${a.key} (ability ${ability}, day ${day})`).toBeGreaterThanOrEqual(30 * DAY);
          lastSeen.set(a.key, a.t);
        }
        clock.t += DAY;
      }
    }
  });

  it('runs Learn -> Train -> Check and passes a skill with coins', () => {
    const progress = freshProgress();
    progress.topics.addsub = { level: 1.6, sd: 0.4, placed: true, answers: 10 };
    let t = Date.UTC(2026, 0, 5, 15);
    const events: string[] = [];
    const s = new LearnSession({ progress, topicId: 'addsub', grade: 2, minutes: 30, now: () => t, rand: seeded(9), onEvent: (e) => events.push(e.type) });
    let step = s.start();
    expect(step.phase).toBe('learn');
    const skill = step.skill.id;
    step = s.next();
    expect(step.phase).toBe('train');
    for (let i = 0; i < R.gate.inARow; i++) {
      step = s.answer(step.question!.answer);
      t += 5000;
      step = s.next();
    }
    expect(step.phase).toBe('check');
    while (step.phase === 'check') {
      step = s.answer(step.question!.answer);
      step = s.next();
    }
    expect(step.phase).toBe('passed');
    expect(step.coins).toBe(R.rewards.passAlone);
    expect(progress.skills[skill].passed).toBe(true);
    expect(events).toContain('reward.granted');
  });

  it('shows the solution after two misses and never counts a retry', () => {
    const progress = freshProgress();
    progress.topics.addsub = { level: 2.0, sd: 0.4, placed: true, answers: 10 };
    const s = new LearnSession({ progress, topicId: 'addsub', grade: 2, minutes: 30, now: () => 0, rand: seeded(4) });
    s.start();
    let step = s.next();
    const before = progress.topics.addsub.level;
    const wrong = step.question!.answerMode === 'yesno' ? (step.question!.answer === 'yes' ? 'no' : 'yes') : 'x';
    step = s.answer(wrong);
    expect(step.resolved).toBe(false);
    const afterFirst = progress.topics.addsub.level;
    expect(afterFirst).toBeLessThan(before);
    step = s.answer(wrong);
    expect(step.resolved).toBe(true);
    expect(step.result).toBe('solution');
    expect(progress.topics.addsub.level).toBe(afterFirst);
  });

  it('locks topics above the grade until their base topic is strong enough', () => {
    const muldiv = learnCatalog.topic('muldiv')!;
    const p = freshProgress();
    // A first grader meets muldiv (from grade 2) only once addition is strong enough.
    expect(topicAccess(muldiv, 1, p).state).toBe('locked');
    p.topics.addsub = { ...newTopicState(2.2), placed: true };
    expect(topicAccess(muldiv, 1, p).state).toBe('open');
    // A second grader has it open straight away.
    expect(topicAccess(muldiv, 2, freshProgress()).state).toBe('open');
    expect(topicAccess(learnCatalog.topic('addsub')!, 1, p).state).toBe('open');
  });
});
