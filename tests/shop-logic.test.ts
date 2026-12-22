import { describe, expect, it } from 'vitest';
import '@/world/catalog';
import '@/learn/catalog';
import '@/learn/generators';
import '@/tasks/catalog';
import '@/wardrobe';
import '@/shop/catalog';
import { loadPacks } from '@/core/packs/packs';
import { bundledPackFiles } from '@/core/packs/bundled';
import { shop, spotScreen } from '@/shop/catalog';
import { BOUGHT, FED, PLAYED, emptyRoom, freeSpot, fridgeFrom, moveToSpot, needsFrom, ownedFrom, putInSpot, roomOf, storedOf, takeOut } from '@/shop/logic';
import type { AppEvent } from '@/core/data/types';

loadPacks(bundledPackFiles);
const ev = (type: string, ts: number, data: unknown): AppEvent => ({ id: `${type}${ts}`, type, ts, childId: 'c', data, deviceId: '' }) as AppEvent;
const H = 3_600_000;

describe('shop packs', () => {
  it('load with food, toys, furniture, themes and spots of both kinds', () => {
    expect(shop.foods().length).toBeGreaterThan(2);
    expect(shop.toys().length).toBeGreaterThan(1);
    expect(shop.themes().length).toBeGreaterThan(1);
    expect(shop.spots().filter((s) => s.kind === 'wall').length).toBeGreaterThanOrEqual(2);
    expect(shop.spots().filter((s) => s.kind === 'floor').length).toBeGreaterThanOrEqual(2);
    expect(shop.decor().some((d) => d.place === 'wall')).toBe(true);
    expect(shop.decor().some((d) => d.place === 'floor')).toBe(true);
  });
  it('keeps furniture interactions as room coordinates (for the walkthrough later)', () => {
    const sofa = shop.decorItem('sofa')!;
    expect(sofa.interactions[0].stand.z).toBeGreaterThan(0);
    expect(sofa.interactions[0].label).toBeTruthy();
  });
  it('projects spots with one function: floor depth maps between the horizon and the front edge', () => {
    const g = shop.geometry();
    const f = spotScreen(shop.spot('f1')!);
    expect(f.y).toBeGreaterThanOrEqual(g.horizon);
    expect(f.y).toBeLessThanOrEqual(g.floorBottom);
    expect(spotScreen({ id: 'x', kind: 'floor', x: 50, z: 0 }).y).toBe(g.horizon);
  });
});

describe('what a child owns and the fridge', () => {
  it('reads purchases from the event log, food is counted and used up', () => {
    const events = [ev(BOUGHT, 1, { kind: 'wear', id: 'hat_top_black', price: 20 }), ev(BOUGHT, 2, { kind: 'food', id: 'pizza', price: 8 }), ev(BOUGHT, 3, { kind: 'food', id: 'pizza', price: 8 }), ev(FED, 4, { foodId: 'pizza', full: 45 })];
    expect(ownedFrom(events).wear.has('hat_top_black')).toBe(true);
    expect(fridgeFrom(events, { apple: 2 })).toEqual({ apple: 2, pizza: 1 });
  });
  it('never goes below zero', () => {
    expect(fridgeFrom([ev(FED, 1, { foodId: 'apple' }), ev(FED, 2, { foodId: 'apple' }), ev(FED, 3, { foodId: 'apple' })], { apple: 2 })).toEqual({});
  });
});

describe("the pet's needs", () => {
  const cfg = shop.needs();
  it('start at the configured values and get hungrier with time', () => {
    const n0 = needsFrom([], 0, cfg, 0);
    expect(n0.full).toBe(cfg.full.start);
    expect(needsFrom([], 5 * H, cfg, 0).full).toBeLessThan(n0.full);
  });
  it('never fall below the minimum', () => {
    expect(needsFrom([], 500 * H, cfg, 0).full).toBe(cfg.full.min);
  });
  it('eating fills the tummy and playing lifts the mood', () => {
    const hungry = needsFrom([], 10 * H, cfg, 0);
    const fed = needsFrom([ev(FED, 10 * H, { full: 40 })], 10 * H, cfg, 0);
    expect(fed.full).toBeGreaterThan(hungry.full);
    const played = needsFrom([ev(PLAYED, 10 * H, { mood: 12 })], 10 * H, cfg, 0);
    expect(played.mood).toBeGreaterThan(hungry.mood);
  });
});

describe('room spots', () => {
  it('start empty and accept furniture only of the right kind', () => {
    let room = emptyRoom();
    expect(freeSpot(room, 'wall')).toBeTruthy();
    room = putInSpot(room, 'w1', 'painting');
    expect(room.spots.w1).toBe('painting');
    expect(putInSpot(room, 'w2', 'sofa')).toEqual(room);
  });
  it('swapping returns the old item to the storeroom, still owned', () => {
    const owned = new Set(['painting', 'clock']);
    let room = putInSpot(emptyRoom(), 'w1', 'painting');
    room = putInSpot(room, 'w1', 'clock');
    expect(room.spots.w1).toBe('clock');
    expect(storedOf(room, owned, 'wall').map((d) => d.id)).toEqual(['painting']);
  });
  it('an item is only in one place at a time', () => {
    let room = putInSpot(emptyRoom(), 'w1', 'painting');
    room = putInSpot(room, 'w2', 'painting');
    expect(Object.values(room.spots).filter((v) => v === 'painting')).toHaveLength(1);
  });
  it('can move between spots of one kind and take out', () => {
    let room = putInSpot(putInSpot(emptyRoom(), 'w1', 'painting'), 'w2', 'clock');
    room = moveToSpot(room, 'w1', 'w2');
    expect(room.spots).toMatchObject({ w1: 'clock', w2: 'painting' });
    expect(moveToSpot(room, 'w1', 'f1')).toEqual(room);
    expect(takeOut(room, 'w1').spots.w1).toBeNull();
  });
  it('fills in spots added to the pack after the room was saved', () => {
    const r = roomOf({ theme: 'sunny', held: null, spots: { w1: 'painting' } });
    expect(Object.keys(r.spots).length).toBe(shop.spots().length);
    expect(r.spots.w1).toBe('painting');
  });
});
