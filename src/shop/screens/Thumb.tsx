import { ANCHORS } from '@/companion/anchors';
import { wardrobe } from '@/wardrobe/catalog';
import { wearStyles } from '@/wardrobe/styles';
import type { CreatureShape } from '@/world/types';

/** The item alone, drawn the way it sits on the given mentor (so the shelf shows the real thing, not a stand-in). */
export function WearThumb({ itemId, shape, size = 56 }: { itemId: string; shape: CreatureShape; size?: number }) {
  const item = wardrobe.item(itemId);
  if (!item) return null;
  const placed = wearStyles.require(item.style).place(ANCHORS[shape]) ?? wearStyles.require(item.style).place(ANCHORS.round);
  if (!placed) return null;
  const b = placed.bounds;
  const pad = 6;
  const w = b.x1 - b.x0 + pad * 2;
  const h = b.y1 - b.y0 + pad * 2;
  const s = Math.max(w, h);
  return (
    <svg width={size} height={size} viewBox={`${b.x0 - pad - (s - w) / 2} ${b.y0 - pad - (s - h) / 2} ${s} ${s}`} role="img" aria-label={item.name}>
      {placed.node(item.colors)}
    </svg>
  );
}
