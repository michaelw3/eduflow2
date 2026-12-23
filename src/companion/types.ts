import type { ComponentType } from 'preact';
import type { Creature } from '@/world/types';
import { Registry } from '@/core/registry';
import type { Worn } from '@/wardrobe/types';

export type Mood = 'idle' | 'happy' | 'sleepy' | 'curious' | 'cheer' | 'comfort';

export interface CompanionProps {
  creature: Creature;
  mood: Mood;
  size: number;
  /** Increments on every tap so the renderer can play a reaction. */
  pokes?: number;
  /** Turns idle motion off (for reduced motion or small thumbnails). */
  still?: boolean;
  label?: string;
  /** What the mentor wears, as item ids by slot. */
  worn?: Worn;
}

/**
 * Companion renderers by name. "vector" ships today; a "rive" renderer can be registered later
 * and creatures switch to it by changing "renderer" in their pack. Nothing else changes.
 */
export const companionRenderers = new Registry<ComponentType<CompanionProps>>('companion renderers');
