import { beforeEach, describe, expect, it } from 'vitest';
import { LocalRepo } from '@/core/data/repo';
import { EduFlowDB } from '@/core/data/db';
import * as state from '@/app/state';
import * as svc from '@/tasks/service';
import { wallet } from '@/core/wallet';
import { LEARNING_DAY } from '@/core/habits';

let n = 0;
let kid1: string, kid2: string;
const input = (o: Partial<svc.TaskInput> = {}): svc.TaskInput => ({
  title: 'לסדר את החדר', icon: 'bed', repeat: 'daily', days: [], verify: 'parent', reward: { coins: 5, tickets: 1, agorot: 250 }, ...o
});

beforeEach(async () => {
  state.useRepoForTests(new LocalRepo(new EduFlowDB(`tasks-${++n}`)));
  await state.boot();
  await state.createFamily('4321');
  kid1 = (await state.addChild({ name: 'נועה', addressing: 'f', age: 8, grade: 3 })).id;
  kid2 = (await state.addChild({ name: 'איתי', addressing: 'm', age: 10, grade: 5 })).id;
  state.activeChildId.value = kid1;
  await svc.refreshTasks(kid1);
});

describe('parent tasks', () => {
  it('rewards arrive only when the parent approves', async () => {
    await svc.addTask(kid1, input());
    const task = svc.tasks.value[0];
    expect(svc.todayItems.value[0].state).toBe('todo');

    await svc.markDone(task);
    expect(svc.todayItems.value[0].state).toBe('waiting');
    expect(wallet.value).toEqual({ coins: 0, tickets: 0 });
    expect(svc.money.value.owed).toBe(0);

    await svc.approve(task, svc.runs.value[0]);
    expect(svc.todayItems.value[0].state).toBe('approved');
    expect(wallet.value).toEqual({ coins: 5, tickets: 1 });
    expect(svc.money.value).toEqual({ earned: 250, paid: 0, owed: 250 });

    await svc.payOut(kid1, 100);
    expect(svc.money.value).toEqual({ earned: 250, paid: 100, owed: 150 });
  });

  it('a sent-back task can be done again and is rewarded only once', async () => {
    await svc.addTask(kid1, input());
    const task = svc.tasks.value[0];
    await svc.markDone(task);
    await svc.sendBack(svc.runs.value[0], '');
    expect(svc.todayItems.value[0].state).toBe('returned');
    expect(svc.runs.value[0].note).toBeTruthy();
    expect(wallet.value.coins).toBe(0);

    await svc.markDone(task);
    expect(svc.todayItems.value[0].state).toBe('waiting');
    await svc.approve(task, svc.runs.value[0]);
    await svc.markDone(task);
    expect(svc.runs.value).toHaveLength(1);
    expect(wallet.value.coins).toBe(5);
  });

  it('every child has their own tasks, money and balance', async () => {
    await svc.addTask(kid1, input());
    await svc.approve(svc.tasks.value[0], undefined);
    state.activeChildId.value = kid2;
    await svc.refreshTasks(kid2);
    expect(svc.tasks.value).toEqual([]);
    expect(svc.money.value.earned).toBe(0);
    expect(wallet.value.coins).toBe(0);
    await svc.addTask(kid2, input({ title: 'שיעורים', reward: { coins: 2, tickets: 0, agorot: 0 } }));
    expect(svc.tasks.value.map((t) => t.title)).toEqual(['שיעורים']);
    state.activeChildId.value = kid1;
    await svc.refreshTasks(kid1);
    expect(svc.money.value.earned).toBe(250);
  });

  it('a parent can view another child without changing who is using the phone', async () => {
    await svc.addTask(kid2, input({ title: 'של איתי' }));
    state.parentUnlocked.value = true;
    svc.parentChildId.value = kid2;
    await svc.refreshTasks();
    expect(svc.tasks.value.map((t) => t.title)).toEqual(['של איתי']);
    expect(state.activeChildId.value).toBe(kid1);
    state.parentUnlocked.value = false;
    expect(svc.currentChildId.value).toBe(kid1);
  });

  it('automatic tasks are approved by themselves when the rule is met', async () => {
    await svc.addTask(kid1, input({ title: 'משימת למידה', verify: 'mission', reward: { coins: 3, tickets: 0, agorot: 0 } }));
    expect(svc.todayItems.value[0].state).toBe('todo');
    await state.getRepo().log({ type: LEARNING_DAY, childId: kid1, data: {} });
    await svc.refreshTasks(kid1);
    expect(svc.todayItems.value[0].state).toBe('approved');
    expect(wallet.value.coins).toBe(3);
    await svc.refreshTasks(kid1);
    expect(wallet.value.coins).toBe(3);
  });

  it('paused tasks are hidden from the child, deleted ones are gone', async () => {
    await svc.addTask(kid1, input());
    await svc.updateTask(svc.tasks.value[0], { active: false });
    expect(svc.todayItems.value).toEqual([]);
    await svc.deleteTask(svc.tasks.value[0]);
    expect(svc.tasks.value).toEqual([]);
  });
});
