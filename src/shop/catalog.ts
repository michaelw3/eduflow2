import { packKinds } from '@/core/packs/packs';
import { PackError, color, num, obj, str } from '@/core/packs/validate';
import type { Decor, Food, Interaction, NeedsConfig, RoomGeometry, Spot, Theme, Toy } from './types';

const foods = new Map<string, Food>();
const toys = new Map<string, Toy>();
const decor = new Map<string, Decor>();
const themes = new Map<string, Theme>();
const spots = new Map<string, Spot>();
let geometry: RoomGeometry = { horizon: 62, floorBottom: 94 };
let starterFridge: Record<string, number> = {};
const DEFAULT_NEEDS: NeedsConfig = { full: { start: 70, perHour: -4, min: 15, max: 100 }, mood: { start: 80, perHour: -1.5, min: 35, max: 100 }, energy: { start: 100, perHour: 6, min: 0, max: 100 } };
let needs: NeedsConfig = DEFAULT_NEEDS;

const list = (raw: Record<string, unknown>, key: string, where: string): unknown[] => {
  const v = raw[key] ?? [];
  if (!Array.isArray(v)) throw new PackError(where, `"${key}" must be a list`);
  return v;
};
const order = (o: Record<string, unknown>, where: string) => (Number.isFinite(o.order) ? num(o, 'order', where) : 100);

packKinds.register('shop', {
  reset() {
    foods.clear();
    toys.clear();
    decor.clear();
    themes.clear();
    spots.clear();
    geometry = { horizon: 62, floorBottom: 94 };
    starterFridge = {};
    needs = DEFAULT_NEEDS;
  },
  load(raw, header) {
    list(raw, 'foods', header.source).forEach((f, i) => {
      const w = `${header.source} foods[${i}]`;
      const o = obj(f, w);
      const id = str(o, 'id', w);
      foods.set(id, { id, name: str(o, 'name', w), icon: str(o, 'icon', w), price: num(o, 'price', w, { min: 0, max: 500 }), full: num(o, 'full', w, { min: 1, max: 100 }), order: order(o, w) });
    });
    list(raw, 'toys', header.source).forEach((t, i) => {
      const w = `${header.source} toys[${i}]`;
      const o = obj(t, w);
      const id = str(o, 'id', w);
      toys.set(id, { id, name: str(o, 'name', w), icon: str(o, 'icon', w), price: num(o, 'price', w, { min: 0, max: 1000 }), mood: num(o, 'mood', w, { min: 1, max: 100 }), order: order(o, w) });
    });
    list(raw, 'decor', header.source).forEach((d, i) => {
      const w = `${header.source} decor[${i}]`;
      const o = obj(d, w);
      const id = str(o, 'id', w);
      const place = str(o, 'place', w);
      if (place !== 'wall' && place !== 'floor') throw new PackError(w, 'place must be "wall" or "floor"');
      const inter = (Array.isArray(o.interactions) ? o.interactions : []).map((x, j): Interaction => {
        const iw = `${w}.interactions[${j}]`;
        const io = obj(x, iw);
        const stand = obj(io.stand, `${iw}.stand`);
        const facing = str(io, 'facing', iw);
        if (!['front', 'back', 'left', 'right'].includes(facing)) throw new PackError(iw, 'facing must be front, back, left or right');
        return { id: str(io, 'id', iw), label: str(io, 'label', iw), stand: { x: num(stand, 'x', iw, { min: 0, max: 100 }), z: num(stand, 'z', iw, { min: 0, max: 100 }) }, facing: facing as Interaction['facing'] };
      });
      decor.set(id, { id, name: str(o, 'name', w), icon: str(o, 'icon', w), price: num(o, 'price', w, { min: 0, max: 2000 }), place, size: num(o, 'size', w, { min: 0.5, max: 2.5 }), w: num(o, 'w', w, { min: 0.3, max: 3 }), h: num(o, 'h', w, { min: 0.3, max: 3 }), interactions: inter, order: order(o, w) });
    });
    list(raw, 'themes', header.source).forEach((t, i) => {
      const w = `${header.source} themes[${i}]`;
      const o = obj(t, w);
      const id = str(o, 'id', w);
      themes.set(id, { id, name: str(o, 'name', w), icon: str(o, 'icon', w), price: num(o, 'price', w, { min: 0, max: 2000 }), wall: color(o, 'wall', w), floor: color(o, 'floor', w), order: order(o, w) });
    });
    list(raw, 'spots', header.source).forEach((s, i) => {
      const w = `${header.source} spots[${i}]`;
      const o = obj(s, w);
      const id = str(o, 'id', w);
      const kind = str(o, 'kind', w);
      if (kind !== 'wall' && kind !== 'floor') throw new PackError(w, 'kind must be "wall" or "floor"');
      spots.set(id, { id, kind, x: num(o, 'x', w, { min: 0, max: 100 }), y: kind === 'wall' ? num(o, 'y', w, { min: 0, max: 100 }) : undefined, z: kind === 'floor' ? num(o, 'z', w, { min: 0, max: 100 }) : undefined });
    });
    if (raw.starterFridge !== undefined) {
      const o = obj(raw.starterFridge, `${header.source} starterFridge`);
      starterFridge = Object.fromEntries(Object.keys(o).map((k) => [k, num(o, k, `${header.source} starterFridge`, { min: 0, max: 20 })]));
    }
    if (raw.needs !== undefined) {
      const o = obj(raw.needs, `${header.source} needs`);
      const one = (k: string) => {
        const n = obj(o[k], `${header.source} needs.${k}`);
        const w = `${header.source} needs.${k}`;
        return { start: num(n, 'start', w, { min: 0, max: 100 }), perHour: num(n, 'perHour', w, { min: -50, max: 50 }), min: num(n, 'min', w, { min: 0, max: 100 }), max: num(n, 'max', w, { min: 0, max: 100 }) };
      };
      needs = { full: one('full'), mood: one('mood'), energy: one('energy') };
    }
    if (raw.room !== undefined) {
      const r = obj(raw.room, `${header.source} room`);
      geometry = { horizon: num(r, 'horizon', `${header.source} room`, { min: 20, max: 80 }), floorBottom: num(r, 'floorBottom', `${header.source} room`, { min: 50, max: 100 }) };
    }
  },
  finish() {
    // A load with no shop pack at all is fine (some tests load only a few packs); a shop pack without spots is not.
    const any = foods.size + toys.size + decor.size + themes.size > 0;
    if (any && !spots.size) throw new PackError('shop packs', 'no room spots are defined');
  }
});

const sorted = <T extends { order: number; price?: number; id: string }>(m: Map<string, T>) => [...m.values()].sort((a, b) => a.order - b.order || (a.price ?? 0) - (b.price ?? 0) || a.id.localeCompare(b.id));
export const shop = {
  foods: () => sorted(foods),
  food: (id: string) => foods.get(id),
  toys: () => sorted(toys),
  toy: (id: string) => toys.get(id),
  decor: () => sorted(decor),
  decorItem: (id: string) => decor.get(id),
  themes: () => sorted(themes),
  theme: (id: string) => themes.get(id),
  spots: (): Spot[] => [...spots.values()],
  spot: (id: string) => spots.get(id),
  geometry: () => geometry,
  starterFridge: () => starterFridge,
  needs: () => needs
};

/** Spot position on the screen as % of the room. One projection for every size. */
export function spotScreen(s: Spot, g: RoomGeometry = geometry): { x: number; y: number } {
  if (s.kind === 'wall') return { x: s.x, y: s.y ?? 20 };
  return { x: s.x, y: g.horizon + ((g.floorBottom - g.horizon) * (s.z ?? 100)) / 100 };
}
