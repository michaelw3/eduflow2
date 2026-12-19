import { signal } from '@preact/signals';
import { activeChild, family, getRepo } from '@/app/state';
import { now, dayKey } from '@/core/clock';
import { LEARNING_DAY } from '@/core/habits';
import { wallet, walletFrom } from '@/core/wallet';
import { LearnSession } from './engine/session';
import { emptyProgress, pruneSeen, type Progress } from './engine/progress';
import { pickTopic } from './engine/planner';
import type { Topic } from './types';

/** Connects the pure engine to storage and the screens. */
export const progress = signal<Progress | null>(null);
/** Parent option: show the engine's reasoning during lessons. */
export const engineView = signal(false);

export async function refreshLearnState(): Promise<void> {
  const child = activeChild.value;
  if (!child) return;
  const repo = getRepo();
  const [p, events, ev] = await Promise.all([repo.getProgress(child.id), repo.events({ childId: child.id }), repo.getValue<boolean>('engineView')]);
  progress.value = p ?? emptyProgress(child.id);
  wallet.value = walletFrom(events);
  engineView.value = !!ev;
}

export async function setEngineView(on: boolean): Promise<void> {
  engineView.value = on;
  await getRepo().setValue('engineView', on);
}

export function todaysTopic(): Topic | null {
  const child = activeChild.value;
  if (!child || !progress.value) return null;
  return pickTopic(progress.value, child.grade, now(), child.focusTopics ?? []);
}

let saveTimer: ReturnType<typeof setTimeout> | null = null;

export function startMission(topicId: string): LearnSession {
  const child = activeChild.value!;
  const p = progress.value ?? emptyProgress(child.id);
  pruneSeen(p, now());
  const repo = getRepo();
  const session = new LearnSession({
    progress: p,
    topicId,
    grade: child.grade,
    minutes: child.sessionMinutes ?? family.value?.settings.sessionMinutes ?? 6,
    now,
    rand: Math.random,
    onEvent: (e) => {
      void repo.log({ type: e.type, childId: child.id, data: e.data });
      if (e.type === 'reward.granted') {
        const d = e.data as { coins?: number; tickets?: number };
        wallet.value = { coins: wallet.value.coins + (d.coins ?? 0), tickets: wallet.value.tickets + (d.tickets ?? 0) };
      }
      if (e.type === 'learn.answer') scheduleSave(p);
      if (e.type === 'learn.missionDone') void finishMission(p);
    }
  });
  return session;
}

function scheduleSave(p: Progress) {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => void saveNow(p), 400);
}

async function saveNow(p: Progress) {
  p.updatedAt = now();
  await getRepo().saveProgress(p);
  progress.value = { ...p };
}

async function finishMission(p: Progress) {
  if (saveTimer) clearTimeout(saveTimer);
  await saveNow(p);
  const child = activeChild.value;
  if (!child) return;
  const repo = getRepo();
  const today = dayKey(now());
  const days = await repo.events({ childId: child.id, type: LEARNING_DAY });
  if (!days.some((e) => dayKey(e.ts) === today)) await repo.log({ type: LEARNING_DAY, childId: child.id, data: { day: today } });
}

/** Saves whatever the session learned so far (used when the child leaves mid-mission). */
export async function saveProgressNow(): Promise<void> {
  if (progress.value) await saveNow(progress.value);
}
