import { dayKey } from './clock';
import type { AppEvent } from './data/types';

/** Event type written once per day the child completes learning (phase 2 writes it). */
export const LEARNING_DAY = 'learning.day';

export function learningDays(events: AppEvent[]): Set<string> {
  return new Set(events.filter((e) => e.type === LEARNING_DAY).map((e) => dayKey(e.ts)));
}

/** Days in a row up to today (today counts if done; a missing today doesn't break yesterday's streak). */
export function currentStreak(days: Set<string>, today: number): number {
  const d = new Date(today);
  if (!days.has(dayKey(d.getTime()))) d.setDate(d.getDate() - 1);
  let streak = 0;
  while (days.has(dayKey(d.getTime()))) {
    streak++;
    d.setDate(d.getDate() - 1);
  }
  return streak;
}

/** The current week, Sunday first (Israeli week), with each day's state. */
export function weekStrip(days: Set<string>, today: number): { letter: string; key: string; done: boolean; isToday: boolean }[] {
  const letters = ['א', 'ב', 'ג', 'ד', 'ה', 'ו', 'ש'];
  const t = new Date(today);
  const start = new Date(t.getFullYear(), t.getMonth(), t.getDate() - t.getDay());
  return letters.map((letter, i) => {
    const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
    const key = dayKey(d.getTime());
    return { letter, key, done: days.has(key), isToday: key === dayKey(today) };
  });
}
