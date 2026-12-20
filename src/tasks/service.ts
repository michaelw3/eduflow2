import { computed, effect, signal } from '@preact/signals';
import { activeChildId, children, getRepo, parentUnlocked, ready } from '@/app/state';
import { dayKey, now } from '@/core/clock';
import { newId } from '@/core/ids';
import { REWARD, wallet, walletFrom } from '@/core/wallet';
import type { AppEvent } from '@/core/data/types';
import { autoRules } from './autoRules';
import { MONEY_PAID, moneyFrom, noReward, runFor, todayList, waitingRuns, type Money } from './logic';
import type { Reward, Task, TaskRun } from './types';

/** The child the parent is looking at in the parent area (the switcher row). Null = the child using the phone. */
export const parentChildId = signal<string | null>(null);
/** Whose tasks and money are loaded: the viewed child in parent mode, otherwise the child using the phone. */
export const currentChildId = computed(() => {
  const viewed = parentUnlocked.value ? parentChildId.value : null;
  return viewed && children.value.some((c) => c.id === viewed) ? viewed : activeChildId.value;
});

/** Tasks, answers and money for ONE child at a time. Everything is per child; switching child reloads it. */
export const tasks = signal<Task[]>([]);
export const runs = signal<TaskRun[]>([]);
export const money = signal<Money>({ earned: 0, paid: 0, owed: 0 });
export const moneyEvents = signal<AppEvent[]>([]);
/** Waiting counts for every child, for the parent's home card ("2 waiting for approval"). */
export const waitingByChild = signal<Record<string, number>>({});

export const today = () => dayKey(now());
export const todayItems = computed(() => todayList(tasks.value, runs.value, today()));
export const waiting = computed(() => waitingRuns(runs.value));

const meta = () => {
  const t = now();
  return { createdAt: t, updatedAt: t, deviceId: '' };
};

export async function refreshTasks(childId: string | null = currentChildId.value): Promise<void> {
  if (!childId) return;
  const repo = getRepo();
  const [t, r, ev] = await Promise.all([repo.listTasks(childId), repo.listRuns(childId), repo.events({ childId })]);
  if (childId !== currentChildId.value) return;
  tasks.value = t;
  runs.value = r;
  moneyEvents.value = ev.filter((e) => e.type === REWARD || e.type === MONEY_PAID);
  money.value = moneyFrom(ev);
  // The top bar always shows the child using the phone, never the one a parent is viewing.
  if (childId === activeChildId.value) wallet.value = walletFrom(ev);
  await checkAutomatic(t, r, ev);
}

/** Tasks the app can check by itself are approved as soon as the rule is met (once per day). */
async function checkAutomatic(list: Task[], done: TaskRun[], events: AppEvent[]): Promise<void> {
  const day = today();
  for (const task of list) {
    if (task.verify === 'parent' || !task.active) continue;
    const rule = autoRules.get(task.verify);
    if (!rule || !rule.done(events, day)) continue;
    const existing = runFor(task, day, done);
    if (existing?.status === 'approved') continue;
    await approve(task, existing, 'auto');
  }
}

export async function refreshWaiting(): Promise<void> {
  const repo = getRepo();
  const out: Record<string, number> = {};
  for (const c of children.value) out[c.id] = waitingRuns(await repo.listRuns(c.id)).length;
  waitingByChild.value = out;
}

// ---- the parent's side: tasks ------------------------------------------------------------

export interface TaskInput {
  title: string;
  icon: string;
  repeat: Task['repeat'];
  days: number[];
  verify: string;
  reward: Reward;
}

export async function addTask(childId: string, input: TaskInput): Promise<void> {
  const task: Task = { id: newId(), childId, ...input, startDay: today(), active: true, ...meta() };
  await getRepo().saveTask(task, { type: 'task.created', data: { taskId: task.id, title: task.title } });
  await refreshTasks(childId);
}

export async function updateTask(task: Task, patch: Partial<TaskInput> & { active?: boolean }): Promise<void> {
  await getRepo().saveTask({ ...task, ...patch }, { type: 'task.updated', data: { taskId: task.id } });
  await refreshTasks(task.childId);
}

export async function deleteTask(task: Task): Promise<void> {
  await getRepo().saveTask({ ...task, deleted: true }, { type: 'task.deleted', data: { taskId: task.id } });
  await refreshTasks(task.childId);
}

// ---- the child's side: "done" ------------------------------------------------------------

export async function markDone(task: Task): Promise<void> {
  const day = today();
  const existing = runFor(task, day, runs.value);
  if (existing && existing.status !== 'returned') return;
  const run: TaskRun = { ...(existing ?? { id: newId(), taskId: task.id, childId: task.childId, day, ...meta() }), day, status: 'waiting', note: undefined };
  await getRepo().saveRun(run, [{ type: 'task.done', data: { taskId: task.id, day } }]);
  await refreshTasks(task.childId);
  await refreshWaiting();
}

// ---- the parent's side: approve, send back, pay ---------------------------------------------

/** Rewards are added ONLY here, when the task is approved (by the parent, or by an automatic rule). */
export async function approve(task: Task, existing: TaskRun | undefined, by: 'parent' | 'auto' = 'parent'): Promise<void> {
  const day = existing?.day ?? today();
  const run: TaskRun = { ...(existing ?? { id: newId(), taskId: task.id, childId: task.childId, day, ...meta() }), day, status: 'approved', note: undefined };
  const r = task.reward ?? noReward;
  const events: { type: string; data?: unknown }[] = [{ type: 'task.approved', data: { taskId: task.id, day, by } }];
  if (r.coins || r.tickets || r.agorot) events.push({ type: REWARD, data: { coins: r.coins, tickets: r.tickets, agorot: r.agorot, source: 'task', taskId: task.id } });
  await getRepo().saveRun(run, events);
  await refreshTasks(task.childId);
  await refreshWaiting();
}

export async function sendBack(run: TaskRun, note: string): Promise<void> {
  await getRepo().saveRun({ ...run, status: 'returned', note: note || 'כמעט! נסו שוב' }, [{ type: 'task.returned', data: { taskId: run.taskId, day: run.day } }]);
  await refreshTasks(run.childId);
  await refreshWaiting();
}

export async function payOut(childId: string, agorot: number): Promise<void> {
  if (agorot <= 0) return;
  await getRepo().log({ type: MONEY_PAID, childId, data: { agorot } });
  await refreshTasks(childId);
}

// Reload whenever the app is ready or another child takes the phone.
effect(() => {
  if (!ready.value) return;
  void refreshWaiting();
  if (currentChildId.value) void refreshTasks(currentChildId.value);
});
