import Dexie, { type Table } from 'dexie';
import type { AppEvent, Child, Family, KeyValue } from './types';

/** The on-device database (IndexedDB). Add a new version() block for every schema change. */
export class EduFlowDB extends Dexie {
  family!: Table<Family, string>;
  children!: Table<Child, string>;
  events!: Table<AppEvent, string>;
  kv!: Table<KeyValue, string>;

  /** Preview builds of a pull request keep their own data, so testing one never touches the real app. */
  constructor(name = __PREVIEW__ ? `eduflow-${__PREVIEW__}` : 'eduflow') {
    super(name);
    this.version(1).stores({
      family: 'id',
      children: 'id, updatedAt',
      events: 'id, ts, type, childId, synced',
      kv: 'key'
    });
  }
}
