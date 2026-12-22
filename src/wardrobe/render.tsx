import type { Anchors } from '@/companion/anchors';
import { parts } from '@/companion/parts';
import { wardrobe } from './catalog';
import { wearStyles } from './styles';
import { WEAR_SLOTS, type WearSlot, type Worn } from './types';

/** Slots a mentor cannot use because one of its own parts is already worn there. */
export function blockedSlots(partIds: string[]): Set<WearSlot> {
  const out = new Set<WearSlot>();
  for (const id of partIds) for (const s of parts.get(id)?.blocks ?? []) out.add(s);
  return out;
}

/** Slots that actually have something on them (and are allowed on this mentor). */
export function wornSlots(worn: Worn | undefined, partIds: string[]): Set<WearSlot> {
  const blocked = blockedSlots(partIds);
  const out = new Set<WearSlot>();
  for (const s of WEAR_SLOTS) {
    const item = worn?.[s.id] ? wardrobe.item(worn[s.id]!) : undefined;
    if (item && !blocked.has(s.id)) out.add(s.id);
  }
  return out;
}

/** Draws what the mentor wears, placed from its anchors. Neck first, then the face, then the head. */
export function wearLayers(worn: Worn | undefined, partIds: string[], a: Anchors) {
  if (!worn) return null;
  const blocked = blockedSlots(partIds);
  const order: WearSlot[] = ['neck', 'glasses', 'hat'];
  return order.map((slot) => {
    const id = worn[slot];
    const item = id ? wardrobe.item(id) : undefined;
    if (!item || blocked.has(slot)) return null;
    const placed = wearStyles.require(item.style).place(a);
    return placed ? <g key={slot}>{placed.node(item.colors)}</g> : null;
  });
}
