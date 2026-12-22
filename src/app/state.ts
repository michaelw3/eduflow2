import { computed, effect, signal } from '@preact/signals';
import { LocalRepo, type Repo } from '@/core/data/repo';
import type { Addressing, Child, ChildAudio, Family } from '@/core/data/types';
import { hashPassword, verifyPassword } from '@/core/auth/password';
import { newId } from '@/core/ids';
import { now } from '@/core/clock';
import { soundOn } from '@/core/audio/sound';
import { voiceOn, voiceRate } from '@/core/audio/voice';

/**
 * App-wide state and the actions that change it.
 * Screens read signals and call these actions; they never touch storage directly.
 */
let repo: Repo = new LocalRepo();

export const ready = signal(false);
export const family = signal<Family | null>(null);
export const children = signal<Child[]>([]);
export const activeChildId = signal<string | null>(null);
/** True while a parent has unlocked parent mode (cleared when leaving it). */
export const parentUnlocked = signal(false);

export const activeChild = computed(() => children.value.find((c) => c.id === activeChildId.value) ?? children.value[0] ?? null);

export function useRepoForTests(r: Repo): void {
  repo = r;
}
export const getRepo = () => repo;

interface DevicePrefs {
  sound: boolean;
  voice: boolean;
  voiceRate: number;
  activeChildId: string | null;
}

export async function boot(): Promise<void> {
  const [fam, kids, prefs] = await Promise.all([repo.getFamily(), repo.listChildren(), repo.getValue<DevicePrefs>('prefs')]);
  family.value = fam ?? null;
  children.value = kids.map((k) => (k.audio || !prefs ? k : { ...k, audio: { sound: prefs.sound, voice: prefs.voice, rate: prefs.voiceRate || 1 } }));
  if (prefs) {
    soundOn.value = prefs.sound;
    voiceOn.value = prefs.voice;
    voiceRate.value = prefs.voiceRate || 1;
  }
  activeChildId.value = prefs?.activeChildId && kids.some((k) => k.id === prefs.activeChildId) ? prefs.activeChildId : (kids[0]?.id ?? null);
  ready.value = true;
}

export async function savePrefs(): Promise<void> {
  await repo.setValue('prefs', { sound: soundOn.value, voice: voiceOn.value, voiceRate: voiceRate.value, activeChildId: activeChildId.value } satisfies DevicePrefs);
}

/** Sound and voice belong to each child. The signals always hold the settings of the child using the phone. */
export const audioOf = (c: Child | null | undefined): ChildAudio => c?.audio ?? { sound: true, voice: true, rate: 1 };

export async function setChildAudio(id: string, patch: Partial<ChildAudio>): Promise<void> {
  const current = children.value.find((c) => c.id === id);
  if (!current) return;
  const child = { ...current, audio: { ...audioOf(current), ...patch } };
  await repo.saveChild(child, { type: 'child.audioChanged', data: patch });
  children.value = children.value.map((c) => (c.id === id ? child : c));
}

export async function toggleSound(): Promise<void> {
  const c = activeChild.value;
  if (c) await setChildAudio(c.id, { sound: !soundOn.value });
  else soundOn.value = !soundOn.value;
}

// Whoever takes the phone brings their own sound and voice settings.
effect(() => {
  const a = audioOf(activeChild.value);
  soundOn.value = a.sound;
  voiceOn.value = a.voice;
  voiceRate.value = a.rate;
});

async function meta() {
  const t = now();
  return { createdAt: t, updatedAt: t, deviceId: await repo.deviceId() };
}

/** Onboarding step 1: the parent sets a password. Creates the family record. */
export async function createFamily(password: string): Promise<void> {
  const fam: Family = {
    id: 'family',
    ...(await meta()),
    parentPassword: await hashPassword(password),
    settings: { sessionMinutes: 6 },
    onboardingDone: false
  };
  await repo.saveFamily(fam, { type: 'family.created' });
  family.value = fam;
}

export async function checkParentPassword(password: string): Promise<boolean> {
  const stored = family.value?.parentPassword;
  if (!stored) return false;
  return verifyPassword(password, stored);
}

export async function changeParentPassword(password: string): Promise<void> {
  if (!family.value) throw new Error('no family yet');
  const fam = { ...family.value, parentPassword: await hashPassword(password) };
  await repo.saveFamily(fam, { type: 'family.passwordChanged' });
  family.value = fam;
}

export async function updateFamilySettings(settings: Partial<Family['settings']>): Promise<void> {
  if (!family.value) return;
  const fam = { ...family.value, settings: { ...family.value.settings, ...settings } };
  await repo.saveFamily(fam, { type: 'family.settingsChanged', data: settings });
  family.value = fam;
}

export async function finishOnboarding(): Promise<void> {
  if (!family.value) return;
  const fam = { ...family.value, onboardingDone: true };
  await repo.saveFamily(fam, { type: 'family.onboardingDone' });
  family.value = fam;
}

export interface ChildInput {
  name: string;
  addressing: Addressing;
  age: number;
  grade: number;
  /** Topics a parent asked to focus on (learning feature). */
  focusTopics?: string[];
  sessionMinutes?: 3 | 6 | 10;
}

export async function addChild(input: ChildInput): Promise<Child> {
  const child: Child = { id: newId(), ...(await meta()), ...input, name: input.name.trim(), companionId: '', ownedCompanions: [] };
  await repo.saveChild(child, { type: 'child.created', data: input });
  children.value = [...children.value, child];
  activeChildId.value = child.id;
  await savePrefs();
  return child;
}

export async function updateChild(id: string, changes: Partial<ChildInput>): Promise<void> {
  const current = children.value.find((c) => c.id === id);
  if (!current) return;
  const child = { ...current, ...changes, name: (changes.name ?? current.name).trim() };
  await repo.saveChild(child, { type: 'child.updated', data: changes });
  children.value = children.value.map((c) => (c.id === id ? child : c));
}

/** Saves other per-child fields (what the mentor wears, the room). Same record, one event for the log. */
export async function patchChild(id: string, patch: Partial<Child>, eventType: string, data?: unknown): Promise<void> {
  const current = children.value.find((c) => c.id === id);
  if (!current) return;
  const child = { ...current, ...patch };
  await repo.saveChild(child, { type: eventType, data });
  children.value = children.value.map((c) => (c.id === id ? child : c));
}

export async function removeChild(id: string): Promise<void> {
  const current = children.value.find((c) => c.id === id);
  if (!current) return;
  await repo.saveChild({ ...current, deleted: true }, { type: 'child.removed' });
  children.value = children.value.filter((c) => c.id !== id);
  if (activeChildId.value === id) activeChildId.value = children.value[0]?.id ?? null;
  await savePrefs();
}

/** The first companion is free; later ones are unlocked in the store (phase 5). */
export async function chooseCompanion(childId: string, creatureId: string): Promise<void> {
  const current = children.value.find((c) => c.id === childId);
  if (!current) return;
  const owned = current.ownedCompanions.includes(creatureId) ? current.ownedCompanions : [...current.ownedCompanions, creatureId];
  const child = { ...current, companionId: creatureId, ownedCompanions: owned };
  await repo.saveChild(child, { type: 'child.companionChosen', data: { creatureId } });
  children.value = children.value.map((c) => (c.id === childId ? child : c));
}

export async function setActiveChild(id: string): Promise<void> {
  activeChildId.value = id;
  await savePrefs();
}

export async function logEvent(type: string, data?: unknown): Promise<void> {
  await repo.log({ type, childId: activeChild.value?.id, data });
}

/** Erases all data on this device (asked for with the parent password). */
export async function wipeEverything(): Promise<void> {
  await repo.wipe();
  family.value = null;
  children.value = [];
  activeChildId.value = null;
  parentUnlocked.value = false;
}
