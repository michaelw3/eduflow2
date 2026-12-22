import { packKinds } from '@/core/packs/packs';
import { PackError, color, num, obj, str } from '@/core/packs/validate';
import { wearStyles } from './styles';
import { WEAR_SLOTS, type WearItem, type WearSlot } from './types';

const items = new Map<string, WearItem>();

packKinds.register('wardrobe', {
  reset() {
    items.clear();
  },
  load(raw, header) {
    const list = raw.items ?? [];
    if (!Array.isArray(list)) throw new PackError(header.source, '"items" must be a list');
    list.forEach((it, i) => {
      const where = `${header.source} items[${i}]`;
      const o = obj(it, where);
      const slot = str(o, 'slot', where) as WearSlot;
      if (!WEAR_SLOTS.some((s) => s.id === slot)) throw new PackError(where, `slot must be one of ${WEAR_SLOTS.map((s) => s.id).join(', ')}`);
      const colors = obj(o.colors, `${where}.colors`);
      const id = str(o, 'id', where);
      items.set(id, {
        id,
        slot,
        name: str(o, 'name', where),
        price: num(o, 'price', where, { min: 0, max: 5000 }),
        style: str(o, 'style', where),
        colors: { main: color(colors, 'main', `${where}.colors`), accent: color(colors, 'accent', `${where}.colors`), trim: color(colors, 'trim', `${where}.colors`) },
        order: Number.isFinite(o.order) ? num(o, 'order', where) : 100,
        pack: header.id
      });
    });
  },
  finish() {
    for (const it of items.values()) {
      const style = wearStyles.get(it.style);
      if (!style) throw new PackError('wardrobe packs', `item "${it.id}" uses an unknown style "${it.style}"`);
      if (style.slot !== it.slot) throw new PackError('wardrobe packs', `item "${it.id}" is a ${it.slot} item but style "${it.style}" is for ${style.slot}`);
    }
  }
});

export const wardrobe = {
  all: (): WearItem[] => [...items.values()].sort((a, b) => a.order - b.order || a.price - b.price || a.id.localeCompare(b.id)),
  bySlot: (slot: WearSlot): WearItem[] => wardrobe.all().filter((i) => i.slot === slot),
  item: (id: string): WearItem | undefined => items.get(id)
};
