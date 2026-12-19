import type { AppEvent } from '@/core/data/types';
import { REWARD } from '@/core/wallet';
import type { Reward, RunStatus, Task, TaskRun } from './types';

/** Parent paid the child some of what is owed. */
export const MONEY_PAID = 'money.paid';

export const noReward: Reward = { coins: 0, tickets: 0, agorot: 0 };

export function dayOfWeek(day: string): number {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d).getDay();
}

/** Does this task show on this day? (A "once" task keeps showing from its start day until it is approved.) */
export function isDue(task: Task, day: string, runs: TaskRun[]): boolean {
  if (!task.active || task.deleted || day < task.startDay) return false;
  if (task.repeat === 'once') return !runs.some((r) => r.taskId === task.id && r.status === 'approved');
  if (task.repeat === 'daily') return true;
  return task.days.includes(dayOfWeek(day));
}

export type TodayState = 'todo' | RunStatus;

export interface TodayItem {
  task: Task;
  state: TodayState;
  run?: TaskRun;
}

/** A "once" task's run can be from any day; repeating tasks look only at today's run. */
export function runFor(task: Task, day: string, runs: TaskRun[]): TaskRun | undefined {
  const mine = runs.filter((r) => r.taskId === task.id && !r.deleted);
  if (task.repeat === 'once') return mine.sort((a, b) => b.updatedAt - a.updatedAt)[0];
  return mine.find((r) => r.day === day);
}

/** The child's list for a day: everything due, with where it stands. Approved ones sink to the bottom. */
export function todayList(tasks: Task[], runs: TaskRun[], day: string): TodayItem[] {
  const order: Record<TodayState, number> = { returned: 0, todo: 1, waiting: 2, approved: 3 };
  return tasks
    .filter((t) => isDue(t, day, runs) || approvedToday(t, runs, day))
    .map((task) => {
      const run = runFor(task, day, runs);
      return { task, run, state: (run?.status ?? 'todo') as TodayState };
    })
    .sort((a, b) => order[a.state] - order[b.state] || a.task.createdAt - b.task.createdAt);
}

function approvedToday(task: Task, runs: TaskRun[], day: string): boolean {
  return runs.some((r) => r.taskId === task.id && r.day === day && r.status === 'approved' && !r.deleted);
}

/** Tasks waiting for the parent, oldest first. */
export const waitingRuns = (runs: TaskRun[]): TaskRun[] => runs.filter((r) => r.status === 'waiting' && !r.deleted).sort((a, b) => a.updatedAt - b.updatedAt);

export interface Money {
  earned: number;
  paid: number;
  owed: number;
}

/** ₪ owed = earned from approved tasks - paid out. Both come from the event log, so they can't drift. */
export function moneyFrom(events: AppEvent[]): Money {
  let earned = 0;
  let paid = 0;
  for (const e of events) {
    const d = e.data as { agorot?: number } | null;
    if (e.type === REWARD) earned += d?.agorot ?? 0;
    else if (e.type === MONEY_PAID) paid += d?.agorot ?? 0;
  }
  return { earned, paid, owed: Math.max(0, earned - paid) };
}

/** "12.50" style amount for ₪ (whole numbers drop the decimals). */
export function shekel(agorot: number): string {
  const v = agorot / 100;
  return Number.isInteger(v) ? String(v) : v.toFixed(2);
}

export function rewardLine(r: Reward): string {
  const parts: string[] = [];
  if (r.coins) parts.push(`${r.coins} מטבעות`);
  if (r.tickets) parts.push(`${r.tickets} כרטיסים`);
  if (r.agorot) parts.push(`${shekel(r.agorot)} ₪`);
  return parts.join(' · ');
}
