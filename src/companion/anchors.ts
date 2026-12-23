import type { CreatureShape } from '@/world/types';

/**
 * Where things sit on each body shape (200 x 200 drawing).
 * Faces, and later wardrobe slots (hat, glasses, neck, held item), are placed from these anchors,
 * so one item fits every creature.
 */
export interface Anchors {
  eyeY: number;
  eyeDX: number;
  eyeR: number;
  mouthY: number;
  cheekY: number;
  headTop: number;
  headWidth: number;
  neckY: number;
  feetY: number;
  /** Radius that covers the whole eye (the eye white, the screen eye of the robot, the rings of the owl). */
  eyeCover: number;
  /** Lowest point of the drawn mouth or beak. */
  mouthBottom: number;
  /** Width of the body just under the head, where scarves and ties sit. */
  neckWidth: number;
}

export const ANCHORS: Record<CreatureShape, Anchors> = {
  round: { eyeY: 100, eyeDX: 22, eyeR: 15, mouthY: 124, cheekY: 122, headTop: 58, headWidth: 104, neckY: 150, feetY: 176, eyeCover: 15, mouthBottom: 140, neckWidth: 80 },
  tall: { eyeY: 104, eyeDX: 20, eyeR: 14, mouthY: 128, cheekY: 124, headTop: 52, headWidth: 92, neckY: 152, feetY: 182, eyeCover: 14, mouthBottom: 144, neckWidth: 70 },
  blob: { eyeY: 112, eyeDX: 22, eyeR: 14, mouthY: 136, cheekY: 132, headTop: 66, headWidth: 110, neckY: 156, feetY: 180, eyeCover: 14, mouthBottom: 152, neckWidth: 80 },
  boxy: { eyeY: 98, eyeDX: 24, eyeR: 13, mouthY: 124, cheekY: 120, headTop: 56, headWidth: 116, neckY: 150, feetY: 180, eyeCover: 15, mouthBottom: 140, neckWidth: 84 },
  owl: { eyeY: 98, eyeDX: 24, eyeR: 19, mouthY: 126, cheekY: 124, headTop: 54, headWidth: 108, neckY: 150, feetY: 182, eyeCover: 19, mouthBottom: 144, neckWidth: 84 }
};
