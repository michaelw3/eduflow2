import type { JSX } from 'preact';
import type { Anchors } from '@/companion/anchors';

/** Where on a mentor a wearable goes. More slots (back, hands, feet...) are added here and in a style. */
export type WearSlot = 'hat' | 'glasses' | 'neck';
export const WEAR_SLOTS: { id: WearSlot; label: string; icon: string }[] = [
  { id: 'hat', label: 'ראש', icon: '🎩' },
  { id: 'glasses', label: 'פנים', icon: '🕶️' },
  { id: 'neck', label: 'צוואר', icon: '🧣' }
];

export interface WearColors {
  main: string;
  accent: string;
  trim: string;
}

export interface Box {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}
export interface Lens {
  cx: number;
  cy: number;
  r: number;
}

/** What a style draws on one particular mentor: the shape, where it ends up, and the lenses of glasses (for the fit test). */
export interface Placed {
  bounds: Box;
  lenses?: Lens[];
  node: (c: WearColors) => JSX.Element;
}

/**
 * A way of drawing a kind of wearable (top hat, round glasses, bow tie...). It never uses fixed positions:
 * everything comes from the mentor's anchors, so one style fits every mentor.
 * It returns null when the mentor has no room for it, and the fit test then insists that this is declared.
 */
export interface WearStyle {
  slot: WearSlot;
  place(a: Anchors): Placed | null;
}

export interface WearItem {
  id: string;
  slot: WearSlot;
  name: string;
  price: number;
  style: string;
  colors: WearColors;
  order: number;
  pack: string;
}

/** What the mentor itself blocks: a creature with its own hat cannot wear another. */
export type Worn = Partial<Record<WearSlot, string>>;
