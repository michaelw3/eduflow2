import type { SkillState, TopicState } from './model';
import { learnRules as R } from './rules';

/** Everything the engine remembers about one child. Saved after every answer. */
export interface Progress {
  childId: string;
  topics: Record<string, TopicState>;
  skills: Record<string, SkillState>;
  /** Question key -> when it was last shown (kept for the repeat window). */
  seen: Record<string, number>;
  /** Per skill: the numbers of its latest questions (near-copy guard). */
  recent: Record<string, string[]>;
  /** Per subject: its one-time warm-up (resumes where it stopped). */
  warmups?: Record<string, WarmupState>;
  updatedAt: number;
}

export interface WarmupState {
  /** Topic of each warm-up question, in order (fixed when the warm-up starts, so it resumes the same way). */
  order: string[];
  asked: number;
  done: boolean;
}

export const emptyProgress = (childId: string): Progress => ({ childId, topics: {}, skills: {}, seen: {}, recent: {}, updatedAt: 0 });

const DAY = 24 * 60 * 60 * 1000;

export function markSeen(p: Progress, skillId: string, key: string, numbersKey: string, now: number): void {
  p.seen[key] = now;
  const list = (p.recent[skillId] ??= []);
  list.push(numbersKey);
  if (list.length > R.repeat.nearWindow) list.splice(0, list.length - R.repeat.nearWindow);
}

export const seenRecently = (p: Progress, key: string, now: number) => p.seen[key] !== undefined && now - p.seen[key] < R.repeat.days * DAY;

/** Drops seen-list entries older than the repeat window, so the list stays small. */
export function pruneSeen(p: Progress, now: number): void {
  for (const [k, t] of Object.entries(p.seen)) if (now - t >= R.repeat.days * DAY) delete p.seen[k];
}

export { DAY };
