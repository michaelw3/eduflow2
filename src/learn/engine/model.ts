import { learnRules as R } from './rules';

/** The child's level in one topic, on the grade scale (3.5 = middle of grade 3), with how sure we are. */
export interface TopicState {
  level: number;
  sd: number;
  placed: boolean;
  answers: number;
  lastPlayed?: number;
  /** Wrong first answers given faster than the guessing threshold (shown to parents). */
  guesses?: number;
}

export interface SkillState {
  attempts: number;
  firstRight: number;
  passed: boolean;
  passedAt?: number;
  lastSeen?: number;
  /** Index into reviewDays for the next review. */
  reviewStep: number;
  nextReview?: number;
  learnCount: number;
}

export const newTopicState = (start: number): TopicState => ({ level: start, sd: R.ability.startSd, placed: false, answers: 0 });
export const newSkillState = (): SkillState => ({ attempts: 0, firstRight: 0, passed: false, reviewStep: 0, learnCount: 0 });

/** Chance of a first-try right answer at this difficulty. */
export function successChance(level: number, difficulty: number, guess = 0): number {
  const p = 1 / (1 + Math.exp(-R.slope * (level - difficulty)));
  return guess + (1 - guess) * p;
}

/** Difficulty that gives the target success rate at this level. */
export function targetDifficulty(level: number, target = R.targetSuccess): number {
  return level - Math.log(target / (1 - target)) / R.slope;
}

/** One answer moves the level: big steps while unsure (placement), small ones later. */
export function updateLevel(t: TopicState, difficulty: number, correct: boolean, guess: number, bounds: [number, number]): TopicState {
  const p = successChance(t.level, difficulty, guess);
  const step = R.ability.baseStep + R.ability.sdStep * t.sd;
  const level = Math.min(bounds[1], Math.max(bounds[0], t.level + step * ((correct ? 1 : 0) - p) * 2));
  return { ...t, level, sd: Math.max(R.ability.sdMin, t.sd * R.ability.sdShrink), answers: t.answers + 1 };
}
