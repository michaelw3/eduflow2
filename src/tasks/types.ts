import type { SyncMeta } from '@/core/data/types';

/** What a finished task is worth. Money is whole agorot (₪1 = 100) so sums are exact. */
export interface Reward {
  coins: number;
  tickets: number;
  agorot: number;
}

export type Repeat = 'once' | 'daily' | 'weekdays';

/**
 * One task a parent gave one child. The checking rule is data: "parent" waits for approval,
 * anything else names an automatic rule from the rules registry (see autoRules.ts).
 */
export interface Task extends SyncMeta {
  childId: string;
  title: string;
  icon: string;
  repeat: Repeat;
  /** For "weekdays": 0 = Sunday ... 6 = Saturday. */
  days: number[];
  /** First day it shows (YYYY-MM-DD). A "once" task shows on this day until it is done. */
  startDay: string;
  verify: string;
  reward: Reward;
  /** Paused tasks stay in the list but don't show to the child. */
  active: boolean;
}

export type RunStatus = 'waiting' | 'approved' | 'returned';

/** The child's answer to one task on one day. No record means "still to do". */
export interface TaskRun extends SyncMeta {
  taskId: string;
  childId: string;
  day: string;
  status: RunStatus;
  /** Set when the parent sends it back ("almost, try again"). */
  note?: string;
}

/** A ready-made task from a "tasks" pack, so parents rarely type from scratch. */
export interface TaskTemplate {
  id: string;
  title: string;
  icon: string;
  repeat: Repeat;
  verify: string;
  reward: Reward;
  order: number;
}
