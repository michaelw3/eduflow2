import Dexie, { type Table } from 'dexie';
import type { AppEvent, Child, Family, KeyValue } from './types';
import type { Progress } from '@/learn/engine/progress';
import type { Task, TaskRun } from '@/tasks/types';

/** The on-device database (IndexedDB). Add a new version() block for every schema change. */
export class EduFlowDB extends Dexie {
  family!: Table<Family, string>;
  children!: Table<Child, string>;
  events!: Table<AppEvent, string>;
  kv!: Table<KeyValue, string>;
  progress!: Table<Progress, string>;
  tasks!: Table<Task, string>;
  taskRuns!: Table<TaskRun, string>;

  /** The test copy keeps its own data, so testing never touches the real app. */
  constructor(name = __PREVIEW__ ? `eduflow-${__PREVIEW__}` : 'eduflow') {
    super(name);
    this.version(1).stores({
      family: 'id',
      children: 'id, updatedAt',
      events: 'id, ts, type, childId, synced',
      kv: 'key'
    });
    // v2: learning progress per child (levels, skills, seen-list).
    this.version(2).stores({ progress: 'childId' });
    // v3: parent tasks and the child's answers to them.
    this.version(3).stores({ tasks: 'id, childId', taskRuns: 'id, childId, taskId, day' });
  }
}
