/** One place for "now", so tests can move time. */
let offset = 0;
export const now = (): number => Date.now() + offset;
export const setClockOffsetForTests = (ms: number): void => { offset = ms; };

/** Local calendar day as YYYY-MM-DD (the child's day, not UTC). */
export function dayKey(ts: number = now()): string {
  const d = new Date(ts);
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}
