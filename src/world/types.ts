export type CreatureShape = 'round' | 'tall' | 'blob' | 'boxy' | 'owl';

export interface CreatureRig {
  /** Which companion renderer draws it ("vector" today, "rive" later). */
  renderer: string;
  shape: CreatureShape;
  colors: { body: string; belly: string; accent: string; detail: string };
  /** Named body parts drawn by the renderer (ears, horns, wings, tail...). */
  parts: string[];
  /** Optional Rive file for when a Rive renderer is added. */
  riveFile?: string;
}

/** What the companion says. Lines may use {name} (child), {me} (creature) and {g:boy form|girl form}. */
export interface CreatureLines {
  greet: string[];
  tap: string[];
  sleepy: string[];
  pick: string[];
  cheer: string[];
  comfort: string[];
}

export interface Creature {
  id: string;
  name: string;
  species: string;
  /** Grammatical gender of the creature, for its own sentences. */
  pronoun: 'm' | 'f';
  /** Can be picked as the first, free companion. */
  starter: boolean;
  order: number;
  blurb: string;
  strengths: string[];
  favoriteFood: string;
  rig: CreatureRig;
  lines: CreatureLines;
  pack: string;
}
