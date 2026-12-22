/**
 * Stored records. Every record carries sync metadata from day one
 * (id, timestamps, device), so a cloud backend can be added later without changing the data.
 */
export interface SyncMeta {
  id: string;
  createdAt: number;
  updatedAt: number;
  /** Device that last changed the record. */
  deviceId: string;
  /** Soft delete, so a deletion can be synced too. */
  deleted?: boolean;
}

export interface PasswordHash {
  algo: 'PBKDF2-SHA256';
  iterations: number;
  salt: string; // base64
  hash: string; // base64
}

export interface FamilySettings {
  /** Default lesson session length in minutes (parent can pick 3, 6 or 10). */
  sessionMinutes: 3 | 6 | 10;
}

export interface Family extends SyncMeta {
  parentPassword: PasswordHash | null;
  settings: FamilySettings;
  onboardingDone: boolean;
}

/** How the app speaks to the child in Hebrew (verb and adjective forms). */
export type Addressing = 'm' | 'f';

export interface Child extends SyncMeta {
  name: string;
  addressing: Addressing;
  age: number;
  /** School grade 1-9 (א-ט). */
  grade: number;
  /** Creature id from a world pack. */
  companionId: string;
  /** Creatures the child owns (the first one is free). */
  ownedCompanions: string[];
  /** Topics a parent asked to focus on (the engine picks only from these until they are strong). */
  focusTopics?: string[];
  /** This child's own sound and voice settings (the parent sets them per child). */
  audio?: ChildAudio;
  /** Daily mission length for this child; falls back to the family default. */
  sessionMinutes?: 3 | 6 | 10;
  /** What the mentor wears, as item ids by slot (the store's wardrobe). */
  worn?: Partial<Record<'hat' | 'glasses' | 'neck', string>>;
  /** The mentor's room: theme, furniture by spot, the toy in hand. */
  room?: { theme: string | null; spots: Record<string, string | null>; held: string | null };
}

export interface ChildAudio {
  sound: boolean;
  voice: boolean;
  rate: number;
}

/** One line in the event log: who did what, when. Uploading this log is how sync will work. */
export interface AppEvent {
  id: string;
  ts: number;
  deviceId: string;
  type: string;
  childId?: string;
  data: unknown;
  /** 0 = not yet sent to a sync backend. */
  synced: 0 | 1;
}

export interface KeyValue {
  key: string;
  value: unknown;
}
