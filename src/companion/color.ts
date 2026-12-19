/** Darkens (negative amount) or lightens (positive) a #RRGGBB color. */
export function shade(hex: string, amount: number): string {
  const n = parseInt(hex.slice(1), 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const out = amount < 0 ? v * (1 + amount) : v + (255 - v) * amount;
    return Math.round(Math.max(0, Math.min(255, out)));
  });
  return '#' + ch.map((v) => v.toString(16).padStart(2, '0')).join('');
}
