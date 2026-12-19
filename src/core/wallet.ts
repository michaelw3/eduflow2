import { signal } from '@preact/signals';
import type { AppEvent } from './data/types';

/** Reward event; parent tasks (phase 4) write the same event, so the balance has one source. */
export const REWARD = 'reward.granted';
export const SPEND = 'reward.spent';

export interface Wallet {
  coins: number;
  tickets: number;
}

/** Balances are computed from the event log, never stored separately, so they can't drift. */
export function walletFrom(events: AppEvent[]): Wallet {
  const w: Wallet = { coins: 0, tickets: 0 };
  for (const e of events) {
    if (e.type !== REWARD && e.type !== SPEND) continue;
    const d = e.data as { coins?: number; tickets?: number };
    const sign = e.type === SPEND ? -1 : 1;
    w.coins += sign * (d.coins ?? 0);
    w.tickets += sign * (d.tickets ?? 0);
  }
  return w;
}

/** The active child's balance, shown in the top bar. The learning service keeps it current. */
export const wallet = signal<Wallet>({ coins: 0, tickets: 0 });
