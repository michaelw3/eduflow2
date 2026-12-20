import { describe, expect, it } from 'vitest';
import { isDue, moneyFrom, MONEY_PAID, rewardLine, shekel, todayList, waitingRuns } from '@/tasks/logic';
import type { Task, TaskRun } from '@/tasks/types';
import type { AppEvent } from '@/core/data/types';

const meta = { createdAt: 1, updatedAt: 1, deviceId: 'd' };
const task = (o: Partial<Task> = {}): Task => ({
  id: 't1', childId: 'c1', title: 'לסדר את החדר', icon: 'bed', repeat: 'daily', days: [], startDay: '2026-12-01', verify: 'parent',
  reward: { coins: 5, tickets: 0, agorot: 200 }, active: true, ...meta, ...o
});
const run = (o: Partial<TaskRun> = {}): TaskRun => ({ id: 'r1', taskId: 't1', childId: 'c1', day: '2026-12-20', status: 'waiting', ...meta, ...o });
const ev = (type: string, data: unknown): AppEvent => ({ id: Math.random().toString(), ts: 1, deviceId: 'd', type, data, synced: 0 });

describe('task schedule', () => {
  it('daily tasks show every day from their start day', () => {
    expect(isDue(task(), '2026-12-20', [])).toBe(true);
    expect(isDue(task(), '2026-11-30', [])).toBe(false);
  });
  it('weekday tasks show only on their days (2026-12-20 is a Sunday)', () => {
    const t = task({ repeat: 'weekdays', days: [0, 3] });
    expect(isDue(t, '2026-12-20', [])).toBe(true);
    expect(isDue(t, '2026-12-21', [])).toBe(false);
    expect(isDue(t, '2026-12-23', [])).toBe(true);
  });
  it('a once task keeps showing until it is approved', () => {
    const t = task({ repeat: 'once' });
    expect(isDue(t, '2026-12-25', [run({ status: 'waiting' })])).toBe(true);
    expect(isDue(t, '2026-12-25', [run({ status: 'approved' })])).toBe(false);
  });
  it('paused and deleted tasks never show', () => {
    expect(isDue(task({ active: false }), '2026-12-20', [])).toBe(false);
    expect(isDue(task({ deleted: true }), '2026-12-20', [])).toBe(false);
  });
});

describe("the child's list", () => {
  it('puts sent-back first, then to-do, waiting, and approved last', () => {
    const tasks = [task({ id: 'a', createdAt: 1 }), task({ id: 'b', createdAt: 2 }), task({ id: 'c', createdAt: 3 }), task({ id: 'd', createdAt: 4 })];
    const runs = [run({ id: 'r1', taskId: 'a', status: 'approved' }), run({ id: 'r2', taskId: 'c', status: 'returned' }), run({ id: 'r3', taskId: 'd', status: 'waiting' })];
    const list = todayList(tasks, runs, '2026-12-20');
    expect(list.map((i) => `${i.task.id}:${i.state}`)).toEqual(['c:returned', 'b:todo', 'd:waiting', 'a:approved']);
  });
  it("yesterday's run doesn't count for today", () => {
    const list = todayList([task()], [run({ day: '2026-12-19', status: 'approved' })], '2026-12-20');
    expect(list[0].state).toBe('todo');
  });
  it('lists what is waiting for the parent, oldest first', () => {
    const w = waitingRuns([run({ id: 'x', updatedAt: 5 }), run({ id: 'y', updatedAt: 2 }), run({ id: 'z', status: 'approved' })]);
    expect(w.map((r) => r.id)).toEqual(['y', 'x']);
  });
});

describe('money', () => {
  it('owed = earned from approved tasks minus paid', () => {
    const m = moneyFrom([ev('reward.granted', { coins: 5, agorot: 250 }), ev('reward.granted', { coins: 3 }), ev(MONEY_PAID, { agorot: 100 })]);
    expect(m).toEqual({ earned: 250, paid: 100, owed: 150 });
  });
  it('formats shekels and reward lines', () => {
    expect(shekel(1000)).toBe('10');
    expect(shekel(1250)).toBe('12.50');
    expect(rewardLine({ coins: 5, tickets: 1, agorot: 250 })).toBe('5 מטבעות · 1 כרטיסים · 2.50 ₪');
  });
});
