import type { Anchors } from '@/companion/anchors';
import type { Box, Placed, WearSlot } from './types';

const W = (b: Box) => b.x1 - b.x0;
const H = (b: Box) => b.y1 - b.y0;

/**
 * The rules a worn item has to meet on every mentor. They are measured from the mentor's own anchors,
 * so a mentor or an item added later is judged by the same rules. Returns the problems found (empty = fits).
 */
export function fitProblems(slot: WearSlot, a: Anchors, p: Placed): string[] {
  const out: string[] = [];
  const b = p.bounds;
  if (b.x0 < 1 || b.y0 < 1 || b.x1 > 199 || b.y1 > 199) out.push(`goes outside the picture (${b.x0.toFixed(0)},${b.y0.toFixed(0)} to ${b.x1.toFixed(0)},${b.y1.toFixed(0)})`);

  if (slot === 'hat') {
    const clear = a.eyeY - a.eyeCover - 3;
    if (b.y1 > clear) out.push(`covers the eyes: its lowest point is ${b.y1.toFixed(0)}, the eyes start at ${clear.toFixed(0)}`);
    if (b.y1 < a.headTop + 4) out.push('floats above the head');
    if (W(b) < a.headWidth * 0.3) out.push('too small for the head');
    if (W(b) > a.headWidth * 1.15) out.push('wider than the head');
  }

  if (slot === 'glasses') {
    const lenses = p.lenses ?? [];
    const want = [100 - a.eyeDX, 100 + a.eyeDX];
    if (lenses.length !== 2) out.push('needs two lenses');
    lenses.forEach((l, i) => {
      if (Math.abs(l.cx - want[i]) > 0.5 || Math.abs(l.cy - a.eyeY) > 0.5) out.push(`lens ${i + 1} is not centred on the eye`);
      if (l.r < a.eyeCover + 2) out.push(`lens ${i + 1} is too small to cover the eye (${l.r.toFixed(1)} < ${a.eyeCover + 2})`);
      if (l.r > a.eyeDX - 0.5) out.push(`lens ${i + 1} touches the other lens`);
    });
    if (b.y1 > a.mouthY - 2) out.push(`reaches the mouth: lowest point ${b.y1.toFixed(0)}, mouth at ${a.mouthY}`);
    if (b.y0 < a.headTop + 4) out.push('sits above the head');
  }

  if (slot === 'neck') {
    if (b.y0 < a.mouthBottom + 2) out.push(`touches the mouth: top ${b.y0.toFixed(0)}, mouth ends at ${a.mouthBottom}`);
    if (b.y1 > a.feetY - 6) out.push(`reaches the feet: bottom ${b.y1.toFixed(0)}, feet at ${a.feetY}`);
    if (Math.abs((b.x0 + b.x1) / 2 - 100) > 0.5) out.push('is not centred');
    if (W(b) > a.neckWidth + 14) out.push('wider than the body');
    if (H(b) < 12) out.push('too small to see');
  }
  return out;
}
