import '@/wardrobe';
import '@/shop/catalog';
import { describe, expect, it } from 'vitest';
import '@/world/catalog';
import '@/learn/catalog';
import '@/learn/generators';
import '@/tasks/catalog';
import { loadPacks } from '@/core/packs/packs';
import { bundledPackFiles } from '@/core/packs/bundled';
import { learnCatalog } from '@/learn/catalog';
import { subjectStats } from '@/learn/stats';
import { emptyProgress } from '@/learn/engine/progress';
import type { AppEvent } from '@/core/data/types';

const DAY = 24 * 60 * 60 * 1000;
const NOW = Date.UTC(2026, 11, 20);
let n = 0;
const answer = (skill: string, o: { correct?: boolean; unaided?: boolean; guess?: boolean; ms?: number; level?: number; daysAgo?: number } = {}): AppEvent => ({
  id: String(++n), ts: NOW - (o.daysAgo ?? 1) * DAY, deviceId: 'd', type: 'learn.answer', synced: 0,
  data: { skill, correct: o.correct ?? true, unaided: o.unaided ?? true, guess: o.guess ?? false, ms: o.ms ?? 6000, level: o.level ?? 3 }
});

loadPacks(bundledPackFiles);
const subject = learnCatalog.subjects()[0].id;
const skills = learnCatalog.skills(learnCatalog.topics(subject)[0].id);

describe('subject statistics for parents', () => {
  it('is empty before the child answers anything', () => {
    const s = subjectStats(subject, emptyProgress('c'), [], NOW);
    expect(s.level).toBeNull();
    expect(s.change).toBeNull();
    expect(s.weak).toEqual([]);
    expect(s.topics.length).toBeGreaterThan(3);
  });

  it('finds strong and weak skills and sorts the weakest first', () => {
    const [a, b] = skills;
    const ev = [
      ...Array.from({ length: 10 }, () => answer(a.id)),
      ...Array.from({ length: 6 }, (_, i) => answer(b.id, { correct: i < 2 }))
    ];
    const s = subjectStats(subject, emptyProgress('c'), ev, NOW);
    expect(s.strong).toEqual([a.name]);
    expect(s.weak).toEqual([b.name]);
    const topic = s.topics.find((t) => t.topicId === a.topic)!;
    expect(topic.skills.map((x) => x.skillId)).toEqual([b.id, a.id]);
    expect(topic.accuracy).toBeCloseTo(12 / 16);
  });

  it('answers with help do not count as knowing, and guessing shows up', () => {
    const a = skills[0];
    const ev = [...Array.from({ length: 5 }, () => answer(a.id, { correct: true, unaided: false })), ...Array.from({ length: 5 }, () => answer(a.id, { correct: false, guess: true, ms: 800 }))];
    const t = subjectStats(subject, emptyProgress('c'), ev, NOW).topics.find((x) => x.topicId === a.topic)!;
    expect(t.accuracy).toBe(0);
    expect(t.guessing).toBe(true);
  });

  it('shows the level trend over 4 weeks and this week\'s minutes', () => {
    const a = skills[0];
    const ev = [answer(a.id, { daysAgo: 26, level: 2 }), answer(a.id, { daysAgo: 14, level: 2.5 }), answer(a.id, { daysAgo: 1, level: 3, ms: 120000 })];
    const s = subjectStats(subject, emptyProgress('c'), ev, NOW);
    expect(s.series.filter((v) => v !== null).length).toBeGreaterThan(1);
    expect(s.change).toBeCloseTo(1, 1);
    expect(s.minutesThisWeek).toBeGreaterThanOrEqual(1);
  });
});
