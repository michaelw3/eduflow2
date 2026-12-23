import { computed, effect, signal } from '@preact/signals';
import { activeChild, activeChildId, getRepo, patchChild, ready } from '@/app/state';
import { now } from '@/core/clock';
import { PREVIEW } from '@/app/version';
import { SPEND, wallet, walletFrom } from '@/core/wallet';
import type { AppEvent } from '@/core/data/types';
import { wardrobe } from '@/wardrobe/catalog';
import type { WearSlot, Worn } from '@/wardrobe/types';
import { shop } from './catalog';
import { BOUGHT, FED, PLAYED, fridgeFrom, needsFrom, ownedFrom, putInSpot, roomOf, takeOut, moveToSpot, type Owned } from './logic';
import type { RoomState, ShopKind } from './types';

/** Everything below is for the child using the phone, and reloads when another child takes it. */
const events = signal<AppEvent[]>([]);
const tick = signal(0);

export const owned = computed<Owned>(() => ownedFrom(events.value));
export const fridge = computed(() => fridgeFrom(events.value, shop.starterFridge()));
export const needs = computed(() => {
  tick.value;
  const since = activeChild.value?.createdAt ?? now();
  return needsFrom(events.value, now(), shop.needs(), since);
});
export const room = computed<RoomState>(() => roomOf(activeChild.value?.room));
export const worn = computed<Worn>(() => activeChild.value?.worn ?? {});
export const coins = computed(() => wallet.value.coins);

export async function loadShop(): Promise<void> {
  const id = activeChildId.value;
  if (!id) return;
  const ev = await getRepo().events({ childId: id });
  if (id !== activeChildId.value) return;
  events.value = ev;
  wallet.value = walletFrom(ev);
}

effect(() => {
  if (!ready.value || !activeChildId.value) return;
  void loadShop();
});
// The needs fade with time even when nothing happens: re-read the clock now and then.
if (typeof window !== 'undefined') setInterval(() => (tick.value += 1), 60_000);

const priceOf = (kind: ShopKind, id: string): number | null => {
  if (kind === 'wear') return wardrobe.item(id)?.price ?? null;
  if (kind === 'food') return shop.food(id)?.price ?? null;
  if (kind === 'toy') return shop.toy(id)?.price ?? null;
  if (kind === 'decor') return shop.decorItem(id)?.price ?? null;
  return shop.theme(id)?.price ?? null;
};

/** On the test app (not the live one) coins are unlimited so everything can be tried. */
export const affords = (price: number) => !!PREVIEW || wallet.value.coins >= price;

export const owns = (kind: Exclude<ShopKind, 'food'>, id: string) => owned.value[kind].has(id);

/** Buys one item with coins. Returns false when it costs more than the child has (nothing is written). */
export async function buy(kind: ShopKind, id: string): Promise<boolean> {
  const childId = activeChildId.value;
  const price = priceOf(kind, id);
  if (!childId || price === null || !affords(price)) return false;
  if (kind !== 'food' && owns(kind, id)) return true;
  const repo = getRepo();
  await repo.log({ type: BOUGHT, childId, data: { kind, id, price } });
  if (price > 0 && !PREVIEW) await repo.log({ type: SPEND, childId, data: { coins: price, source: 'shop', kind, id } });
  await loadShop();
  return true;
}

export async function wear(slot: WearSlot, itemId: string | null): Promise<void> {
  const c = activeChild.value;
  if (!c) return;
  const next: Worn = { ...(c.worn ?? {}), [slot]: itemId ?? undefined };
  if (!itemId) delete next[slot];
  await patchChild(c.id, { worn: next }, 'child.worn', { slot, itemId });
}

export async function feed(foodId: string): Promise<boolean> {
  const childId = activeChildId.value;
  const f = shop.food(foodId);
  if (!childId || !f || !(fridge.value[foodId] > 0)) return false;
  await getRepo().log({ type: FED, childId, data: { foodId, full: f.full } });
  await loadShop();
  return true;
}

export async function saveRoom(next: RoomState): Promise<void> {
  const c = activeChild.value;
  if (c) await patchChild(c.id, { room: next }, 'child.room', { theme: next.theme });
}

/** Picks up (or puts away) a toy. Starting a game lifts the mood. */
export async function playWith(toyId: string | null): Promise<void> {
  const childId = activeChildId.value;
  const t = toyId ? shop.toy(toyId) : undefined;
  if (!childId) return;
  await saveRoom({ ...room.value, held: toyId });
  if (t) {
    await getRepo().log({ type: PLAYED, childId, data: { toyId, mood: t.mood } });
    await loadShop();
  }
}

export const setTheme = (themeId: string) => saveRoom({ ...room.value, theme: themeId });
export const putFurniture = (spotId: string, decorId: string) => saveRoom(putInSpot(room.value, spotId, decorId));
export const storeFurniture = (spotId: string) => saveRoom(takeOut(room.value, spotId));
export const moveFurniture = (from: string, to: string) => saveRoom(moveToSpot(room.value, from, to));
