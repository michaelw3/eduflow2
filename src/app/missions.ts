import { Registry } from '@/core/registry';

/** Something the home screen's "today's mission" button can open. */
export interface Mission {
  title: string;
  path: string;
}

/**
 * Mission sources by id, asked in order. Learning registers one; later a parent task or an event
 * can register its own without the home screen changing.
 */
export const missionSources = new Registry<{ order: number; pick: () => Mission | null }>('mission sources');

export function missionFor(): Mission | null {
  for (const s of missionSources.all().sort((a, b) => a.order - b.order)) {
    const m = s.pick();
    if (m) return m;
  }
  return null;
}
