import type { WearSlot } from '@/wardrobe/types';

export interface Food {
  id: string;
  name: string;
  icon: string;
  price: number;
  /** How much it fills the tummy (0-100). */
  full: number;
  order: number;
}
export interface Toy {
  id: string;
  name: string;
  icon: string;
  price: number;
  /** How much a game with it lifts the mood (0-100). */
  mood: number;
  order: number;
}

/** Something the mentor can do with a piece of furniture. The walkthrough game (later) uses these, so they are data from day one. */
export interface Interaction {
  id: string;
  label: string;
  /** Where the mentor stands in the room: x across (0-100), z depth (0 = back wall, 100 = front). */
  stand: { x: number; z: number };
  facing: 'front' | 'back' | 'left' | 'right';
}

export type SpotKind = 'wall' | 'floor';
export interface Decor {
  id: string;
  name: string;
  icon: string;
  price: number;
  place: SpotKind;
  /** Size relative to a normal item (a sofa is bigger than a clock). */
  size: number;
  /** Drawn size in room units (one unit is about 0.4 of the mentor's height): width and height. */
  w: number;
  h: number;
  interactions: Interaction[];
  order: number;
}
export interface Theme {
  id: string;
  name: string;
  icon: string;
  price: number;
  wall: string;
  floor: string;
  order: number;
}

/** A place in the room. Positions are room coordinates, never pixels, so one projection fits every screen. */
export interface Spot {
  id: string;
  kind: SpotKind;
  x: number;
  /** Wall spots: height on the wall (% of the room). Floor spots: depth z (0 back, 100 front). */
  y?: number;
  z?: number;
}
export interface RoomGeometry {
  /** Where the floor starts, as % of the room height. */
  horizon: number;
  /** Where the front edge of the floor is. */
  floorBottom: number;
}

export interface RoomState {
  theme: string | null;
  /** Spot id -> decor id (null = empty). */
  spots: Record<string, string | null>;
  /** The toy the mentor is playing with right now, if any. */
  held: string | null;
}

export type ShopKind = 'wear' | 'food' | 'toy' | 'decor' | 'theme';
export type { WearSlot };

/** How one of the pet's needs changes with time (per hour) and where it starts and stops. */
export interface NeedRule {
  start: number;
  perHour: number;
  min: number;
  max: number;
}
export interface NeedsConfig {
  full: NeedRule;
  mood: NeedRule;
  energy: NeedRule;
}
export interface Needs {
  full: number;
  mood: number;
  energy: number;
}
