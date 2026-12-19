import { dayKey } from '@/core/clock';
import { LEARNING_DAY } from '@/core/habits';
import { Registry } from '@/core/registry';
import type { AppEvent } from '@/core/data/types';

/**
 * Rules that let the app check a task by itself ("did a learning mission today?").
 * A task names a rule by id; new rules register here and become pickable in packs without UI changes.
 */
export interface AutoRule {
  label: string;
  /** True when the child already did it on this day. */
  done(events: AppEvent[], day: string): boolean;
}

export const autoRules = new Registry<AutoRule>('task checking rules');

autoRules.register('mission', {
  label: 'נבדק לבד: משימת למידה',
  done: (events, day) => events.some((e) => e.type === LEARNING_DAY && dayKey(e.ts) === day)
});
