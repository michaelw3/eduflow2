import { describe, expect, it } from 'vitest';
import '@/world/catalog';
import '@/wardrobe';
import '@/shop/catalog';
import '@/learn/catalog';
import '@/learn/generators';
import '@/tasks/catalog';
import { loadPacks } from '@/core/packs/packs';
import { bundledPackFiles } from '@/core/packs/bundled';
import { world } from '@/world/catalog';
import { wardrobe } from '@/wardrobe/catalog';
import { wearStyles } from '@/wardrobe/styles';
import { blockedSlots } from '@/wardrobe/render';
import { fitProblems } from '@/wardrobe/fit';
import { ANCHORS } from '@/companion/anchors';
import { WEAR_SLOTS } from '@/wardrobe/types';

/**
 * Every wearable on every mentor, measured from the mentor's own anchors.
 * A new item or a new mentor in a pack is judged by exactly these rules, so a bow tie on the mouth
 * or glasses beside the eyes cannot be added by accident.
 * NO_ROOM lists the combinations that are knowingly not offered (the style returns "no room" on that body).
 */
const NO_ROOM: Record<string, string[]> = {};

loadPacks(bundledPackFiles);

describe('wardrobe fit', () => {
  it('has items in every slot', () => {
    for (const s of WEAR_SLOTS) expect(wardrobe.bySlot(s.id).length, s.id).toBeGreaterThanOrEqual(2);
  });

  for (const c of world.creatures()) {
    describe(`on ${c.id} (${c.rig.shape})`, () => {
      const a = ANCHORS[c.rig.shape];
      const blocked = blockedSlots(c.rig.parts);
      for (const item of wardrobe.all()) {
        if (blocked.has(item.slot)) continue;
        it(`${item.id} fits`, () => {
          const placed = wearStyles.require(item.style).place(a);
          if (!placed) {
            expect(NO_ROOM[c.id] ?? [], `${item.id} has no room on ${c.id}; list it in NO_ROOM on purpose`).toContain(item.id);
            return;
          }
          expect(NO_ROOM[c.id] ?? [], `${item.id} fits on ${c.id} but is listed as NO_ROOM`).not.toContain(item.id);
          expect(fitProblems(item.slot, a, placed), `${item.id} on ${c.id}`).toEqual([]);
        });
      }
    });
  }

  it('every mentor can wear something in every slot, or says why not', () => {
    for (const c of world.creatures()) {
      const blocked = blockedSlots(c.rig.parts);
      for (const s of WEAR_SLOTS) {
        if (blocked.has(s.id)) continue;
        const ok = wardrobe.bySlot(s.id).some((i) => wearStyles.require(i.style).place(ANCHORS[c.rig.shape]));
        expect(ok, `${c.id} cannot wear anything in slot ${s.id}`).toBe(true);
      }
    }
  });
});
