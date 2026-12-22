import { LEARNING_DAY } from '@/core/habits';
import type { AppEvent } from '@/core/data/types';
import { shop } from './catalog';
import type { Needs, NeedsConfig, NeedRule, RoomState, ShopKind, SpotKind } from './types';

export const BOUGHT = 'shop.bought';
export const FED = 'pet.fed';
export const PLAYED = 'pet.played';

export interface Owned {
  wear: Set<string>;
  toy: Set<string>;
  decor: Set<string>;
  theme: Set<string>;
}

/** What a child owns is read from the purchases in the event log. Food is counted separately (it gets used up). */
export function ownedFrom(events: AppEvent[]): Owned {
  const o: Owned = { wear: new Set(), toy: new Set(), decor: new Set(), theme: new Set() };
  for (const e of events) {
    if (e.type !== BOUGHT) continue;
    const d = e.data as { kind: ShopKind; id: string };
    if (d.kind !== 'food') o[d.kind].add(d.id);
  }
  return o;
}

/** Food in the fridge: what was bought (and the starter kit) minus what was eaten. */
export function fridgeFrom(events: AppEvent[], starter: Record<string, number> = {}): Record<string, number> {
  const f: Record<string, number> = { ...starter };
  for (const e of events) {
    const d = e.data as { kind?: ShopKind; id?: string; foodId?: string };
    if (e.type === BOUGHT && d.kind === 'food' && d.id) f[d.id] = (f[d.id] ?? 0) + 1;
    if (e.type === FED && d.foodId) f[d.foodId] = Math.max(0, (f[d.foodId] ?? 0) - 1);
  }
  for (const k of Object.keys(f)) if (!f[k]) delete f[k];
  return f;
}

const clamp = (r: NeedRule, v: number) => Math.max(r.min, Math.min(r.max, v));

/** The pet's needs. They move with time and with what happens (eating, playing, learning); never stored, so they cannot drift. */
export function needsFrom(events: AppEvent[], nowMs: number, cfg: NeedsConfig, sinceMs: number): Needs {
  const list = [...events].sort((a, b) => a.ts - b.ts);
  let n: Needs = { full: cfg.full.start, mood: cfg.mood.start, energy: cfg.energy.start };
  let t = sinceMs;
  const advance = (to: number) => {
    const h = Math.max(0, to - t) / 3_600_000;
    n = { full: clamp(cfg.full, n.full + cfg.full.perHour * h), mood: clamp(cfg.mood, n.mood + cfg.mood.perHour * h), energy: clamp(cfg.energy, n.energy + cfg.energy.perHour * h) };
    t = Math.max(t, to);
  };
  for (const e of list) {
    if (e.ts > nowMs) break;
    if (e.type !== FED && e.type !== PLAYED && e.type !== 'companion.petted' && e.type !== LEARNING_DAY && e.type !== 'task.approved') continue;
    advance(e.ts);
    const d = e.data as { full?: number; mood?: number };
    if (e.type === FED) n.full = clamp(cfg.full, n.full + (d.full ?? 0));
    if (e.type === PLAYED) {
      n.mood = clamp(cfg.mood, n.mood + (d.mood ?? 0));
      n.energy = clamp(cfg.energy, n.energy - 5);
    }
    if (e.type === 'companion.petted') n.mood = clamp(cfg.mood, n.mood + 2);
    if (e.type === LEARNING_DAY) {
      n.mood = clamp(cfg.mood, n.mood + 8);
      n.energy = clamp(cfg.energy, n.energy - 10);
    }
    if (e.type === 'task.approved') n.mood = clamp(cfg.mood, n.mood + 6);
  }
  advance(nowMs);
  return { full: Math.round(n.full), mood: Math.round(n.mood), energy: Math.round(n.energy) };
}

// ---- the room: spots by kind, swapping and storing ------------------------------------------

export const emptyRoom = (): RoomState => ({ theme: null, spots: Object.fromEntries(shop.spots().map((s) => [s.id, null])), held: null });

/** A saved room may predate a spot added later: fill the gaps. */
export function roomOf(saved: RoomState | undefined): RoomState {
  const base = emptyRoom();
  return saved ? { theme: saved.theme ?? null, held: saved.held ?? null, spots: { ...base.spots, ...saved.spots } } : base;
}

export const placedIds = (room: RoomState): string[] => Object.values(room.spots).filter((v): v is string => !!v);
export const isPlaced = (room: RoomState, id: string) => placedIds(room).includes(id);
export const spotsOf = (kind: SpotKind) => shop.spots().filter((s) => s.kind === kind);
export const freeSpot = (room: RoomState, kind: SpotKind) => spotsOf(kind).find((s) => !room.spots[s.id]);
/** Owned furniture of this kind that is not in the room: it is in the storeroom, still owned. */
export const storedOf = (room: RoomState, owned: Set<string>, kind: SpotKind) => shop.decor().filter((d) => d.place === kind && owned.has(d.id) && !isPlaced(room, d.id));

/** Puts a decor item into a spot of its kind. Whatever was there goes back to the storeroom (it stays owned). */
export function putInSpot(room: RoomState, spotId: string, decorId: string): RoomState {
  const spot = shop.spot(spotId);
  const item = shop.decorItem(decorId);
  if (!spot || !item || spot.kind !== item.place) return room;
  const spots = { ...room.spots };
  for (const k of Object.keys(spots)) if (spots[k] === decorId) spots[k] = null;
  spots[spotId] = decorId;
  return { ...room, spots };
}

export function takeOut(room: RoomState, spotId: string): RoomState {
  return { ...room, spots: { ...room.spots, [spotId]: null } };
}

/** Moves an item to another spot of the same kind; two items trade places. */
export function moveToSpot(room: RoomState, from: string, to: string): RoomState {
  const a = shop.spot(from);
  const b = shop.spot(to);
  if (!a || !b || a.kind !== b.kind || from === to) return room;
  return { ...room, spots: { ...room.spots, [from]: room.spots[to] ?? null, [to]: room.spots[from] ?? null } };
}
