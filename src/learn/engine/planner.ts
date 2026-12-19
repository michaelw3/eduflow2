import { learnCatalog as C } from '../catalog';
import type { Skill, Topic } from '../types';
import { newSkillState, newTopicState, targetDifficulty, type TopicState } from './model';
import { DAY, type Progress } from './progress';
import { learnRules as R } from './rules';

export type TopicAccess =
  | { state: 'open' }
  | { state: 'locked'; missing: { topic: Topic; level: number }[] }
  | { state: 'soon' }
  /** A parent chose focus topics: others wait until those are done. */
  | { state: 'focus'; topics: Topic[] };

/**
 * Topics up to the child's grade are open ("to check"). Topics above it open only when
 * their base topics reach the gate level. Topics without content yet are "soon".
 */
export function topicAccess(topic: Topic, grade: number, p: Progress): TopicAccess {
  if (C.contentTop(topic.id) === null) return { state: 'soon' };
  if (topic.from < grade + 1) return { state: 'open' };
  const missing = topic.gates
    .filter((g) => (p.topics[g.topic]?.level ?? -1) < g.level)
    .map((g) => ({ topic: C.topic(g.topic)!, level: g.level }));
  return missing.length ? { state: 'locked', missing } : { state: 'open' };
}

/** Level range a topic can hold: a little below its first skill to a little above its last. */
export function levelBounds(topicId: string): [number, number] {
  return [(C.contentBottom(topicId) ?? 0) - 0.5, (C.contentTop(topicId) ?? 12) + 1];
}

/** Where a new topic starts: the child's grade, kept inside the topic's content. */
export function startLevel(topicId: string, grade: number): number {
  const lo = C.contentBottom(topicId) ?? grade;
  const hi = C.contentTop(topicId) ?? grade;
  return Math.min(hi + 0.3, Math.max(lo, grade + 0.3));
}

export function topicState(p: Progress, topicId: string, grade: number): TopicState {
  return (p.topics[topicId] ??= newTopicState(startLevel(topicId, grade)));
}

export const skillState = (p: Progress, skillId: string) => (p.skills[skillId] ??= newSkillState());

export function isKnown(p: Progress, skill: Skill): boolean {
  const t = p.topics[skill.topic];
  const s = p.skills[skill.id];
  if (s?.passed) return true;
  return !!t && t.placed && t.level - skill.grade >= R.ability.knownMargin;
}

export function dueReviews(p: Progress, topicId: string, now: number): Skill[] {
  return C.skills(topicId).filter((s) => {
    const st = p.skills[s.id];
    return st?.passed && st.nextReview !== undefined && st.nextReview <= now;
  });
}

/** The skill to work on next: a due review sometimes, otherwise the open skill nearest the 80% target. */
export function pickSkill(p: Progress, topicId: string, grade: number, now: number, rand: () => number, avoid?: string): { skill: Skill; review: boolean } | null {
  const all = C.skills(topicId);
  if (!all.length) return null;
  const reviews = dueReviews(p, topicId, now).filter((s) => s.id !== avoid);
  if (reviews.length && rand() < R.reviewShare) return { skill: reviews[0], review: true };
  const t = topicState(p, topicId, grade);
  const target = targetDifficulty(t.level);
  const open = all.filter((s) => !isKnown(p, s));
  const pool = open.length ? open : all;
  const ranked = [...pool].sort((a, b) => Math.abs(a.grade - target) - Math.abs(b.grade - target) || a.grade - b.grade);
  const pick = ranked.find((s) => s.id !== avoid) ?? ranked[0];
  return { skill: pick, review: false };
}

/** The skill nearest a given difficulty (used by placement, which aims at the level itself). */
export function skillNear(topicId: string, difficulty: number, avoid?: string): Skill | null {
  const all = C.skills(topicId);
  if (!all.length) return null;
  const ranked = [...all].sort((a, b) => Math.abs(a.grade - difficulty) - Math.abs(b.grade - difficulty));
  return ranked.find((s) => s.id !== avoid) ?? ranked[0];
}

/** An easier skill than this one, for a refresh or to end on a win. */
export function easierSkill(skill: Skill): Skill | null {
  const list = C.skills(skill.topic).filter((s) => s.grade < skill.grade);
  return list.length ? list[list.length - 1] : null;
}

/**
 * Today's mission: a focus topic set by the parent first, then a topic with a due review,
 * then the open topic the child has practised least recently, preferring ones below their grade level.
 */
/** A focus topic is done when every skill up to the child's grade is passed or clearly known. */
export function focusDone(p: Progress, topicId: string, grade: number): boolean {
  return C.skills(topicId)
    .filter((s) => s.grade < grade + 1)
    .every((s) => isKnown(p, s));
}

/** Access for a child, including the parent's focus topics. */
export function accessFor(topic: Topic, grade: number, p: Progress, focus: string[] = []): TopicAccess {
  const base = topicAccess(topic, grade, p);
  if (base.state !== 'open' || !focus.length || focus.includes(topic.id)) return base;
  const pending = focus.filter((id) => C.topic(id) && C.skills(id).length && !focusDone(p, id, grade));
  return pending.length ? { state: 'focus', topics: pending.map((id) => C.topic(id)!) } : base;
}

export function pickTopic(p: Progress, grade: number, now: number, focus: string[] = []): Topic | null {
  const open = C.topics().filter((t) => accessFor(t, grade, p, focus).state === 'open');
  if (!open.length) return null;
  const focused = open.filter((t) => focus.includes(t.id) && !focusDone(p, t.id, grade));
  const pool = focused.length ? focused : open;
  const withReview = pool.find((t) => dueReviews(p, t.id, now).length > 0);
  if (withReview && !focused.length) return withReview;
  const score = (t: Topic) => {
    const st = p.topics[t.id];
    const last = st?.lastPlayed ?? 0;
    const behind = st ? Math.max(0, Math.min(grade + 0.5, C.contentTop(t.id) ?? grade) - st.level) : 1;
    return (now - last) / DAY + behind * 2;
  };
  return [...pool].sort((a, b) => score(b) - score(a) || a.order - b.order)[0];
}
