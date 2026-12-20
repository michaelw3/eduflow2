import { EduFlowDB } from './db';
import type { AppEvent, Child, Family } from './types';
import type { Progress } from '@/learn/engine/progress';
import type { Task, TaskRun } from '@/tasks/types';
import { newId } from '../ids';
import { now } from '../clock';

/**
 * The storage interface every screen and engine talks to.
 * Today it is backed by IndexedDB on the device; a sync-enabled version can wrap it later
 * without any screen changing.
 */
export interface Repo {
  deviceId(): Promise<string>;
  getFamily(): Promise<Family | undefined>;
  saveFamily(family: Family, event: EventInput): Promise<void>;
  listChildren(): Promise<Child[]>;
  saveChild(child: Child, event: EventInput): Promise<void>;
  log(event: EventInput): Promise<AppEvent>;
  events(filter?: { childId?: string; type?: string; since?: number }): Promise<AppEvent[]>;
  getProgress(childId: string): Promise<Progress | undefined>;
  saveProgress(progress: Progress): Promise<void>;
  listTasks(childId: string): Promise<Task[]>;
  saveTask(task: Task, event: EventInput): Promise<void>;
  listRuns(childId: string): Promise<TaskRun[]>;
  saveRun(run: TaskRun, events: EventInput[]): Promise<void>;
  getValue<T>(key: string): Promise<T | undefined>;
  setValue(key: string, value: unknown): Promise<void>;
  wipe(): Promise<void>;
}

export interface EventInput {
  type: string;
  childId?: string;
  data?: unknown;
}

export class LocalRepo implements Repo {
  private db: EduFlowDB;
  private device: string | null = null;

  constructor(db = new EduFlowDB()) {
    this.db = db;
  }

  async deviceId(): Promise<string> {
    if (this.device) return this.device;
    const row = await this.db.kv.get('deviceId');
    if (row && typeof row.value === 'string') return (this.device = row.value);
    const id = newId();
    await this.db.kv.put({ key: 'deviceId', value: id });
    return (this.device = id);
  }

  private async makeEvent(input: EventInput): Promise<AppEvent> {
    return { id: newId(), ts: now(), deviceId: await this.deviceId(), type: input.type, childId: input.childId, data: input.data ?? null, synced: 0 };
  }

  async getFamily() {
    return this.db.family.get('family');
  }

  async saveFamily(family: Family, input: EventInput) {
    const ev = await this.makeEvent(input);
    await this.db.transaction('rw', this.db.family, this.db.events, async () => {
      await this.db.family.put({ ...family, id: 'family', updatedAt: ev.ts, deviceId: ev.deviceId });
      await this.db.events.add(ev);
    });
  }

  async listChildren() {
    const all = await this.db.children.toArray();
    return all.filter((c) => !c.deleted).sort((a, b) => a.createdAt - b.createdAt);
  }

  async saveChild(child: Child, input: EventInput) {
    const ev = await this.makeEvent({ ...input, childId: child.id });
    await this.db.transaction('rw', this.db.children, this.db.events, async () => {
      await this.db.children.put({ ...child, updatedAt: ev.ts, deviceId: ev.deviceId });
      await this.db.events.add(ev);
    });
  }

  async log(input: EventInput) {
    const ev = await this.makeEvent(input);
    await this.db.events.add(ev);
    return ev;
  }

  async events(filter: { childId?: string; type?: string; since?: number } = {}) {
    let rows = await this.db.events.orderBy('ts').toArray();
    if (filter.childId) rows = rows.filter((e) => e.childId === filter.childId);
    if (filter.type) rows = rows.filter((e) => e.type === filter.type);
    if (filter.since !== undefined) rows = rows.filter((e) => e.ts >= filter.since!);
    return rows;
  }

  async getProgress(childId: string) {
    return this.db.progress.get(childId);
  }

  async saveProgress(progress: Progress) {
    await this.db.progress.put(progress);
  }

  async listTasks(childId: string) {
    const all = await this.db.tasks.where('childId').equals(childId).toArray();
    return all.filter((t) => !t.deleted).sort((a, b) => a.createdAt - b.createdAt);
  }

  async saveTask(task: Task, input: EventInput) {
    const ev = await this.makeEvent({ ...input, childId: task.childId });
    await this.db.transaction('rw', this.db.tasks, this.db.events, async () => {
      await this.db.tasks.put({ ...task, updatedAt: ev.ts, deviceId: ev.deviceId });
      await this.db.events.add(ev);
    });
  }

  async listRuns(childId: string) {
    return this.db.taskRuns.where('childId').equals(childId).toArray();
  }

  /** A run and the events it causes (task.done, reward.granted...) are saved together or not at all. */
  async saveRun(run: TaskRun, inputs: EventInput[]) {
    const evs: AppEvent[] = [];
    for (const i of inputs) evs.push(await this.makeEvent({ ...i, childId: run.childId }));
    const ts = evs[0]?.ts ?? Date.now();
    await this.db.transaction('rw', this.db.taskRuns, this.db.events, async () => {
      await this.db.taskRuns.put({ ...run, updatedAt: ts, deviceId: await this.deviceId() });
      await this.db.events.bulkAdd(evs);
    });
  }

  async getValue<T>(key: string) {
    const row = await this.db.kv.get(key);
    return row?.value as T | undefined;
  }

  async setValue(key: string, value: unknown) {
    await this.db.kv.put({ key, value });
  }

  /** Deletes everything on this device except the device id. */
  async wipe() {
    const device = await this.deviceId();
    await this.db.transaction('rw', [this.db.family, this.db.children, this.db.events, this.db.kv, this.db.progress, this.db.tasks, this.db.taskRuns], async () => {
      await Promise.all([this.db.family.clear(), this.db.children.clear(), this.db.events.clear(), this.db.kv.clear(), this.db.progress.clear(), this.db.tasks.clear(), this.db.taskRuns.clear()]);
      await this.db.kv.put({ key: 'deviceId', value: device });
    });
  }
}
