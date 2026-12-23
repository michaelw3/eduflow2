import { Registry } from '@/core/registry';
import type { Lens, Placed, WearStyle } from './types';

/** Wearable styles by name. A new look is one entry here; items in packs pick a style and colors. */
export const wearStyles = new Registry<WearStyle>('wear styles');

const INK = '#1F2340';
const box = (x0: number, y0: number, x1: number, y1: number) => ({ x0, y0, x1, y1 });

// ---- hats: sit on the head, always clear of the eyes -------------------------------------------

wearStyles.register('topHat', {
  slot: 'hat',
  place(a) {
    const base = a.headTop + 7;
    const brim = a.headWidth * 0.5;
    const cw = a.headWidth * 0.56;
    const ch = a.headWidth * 0.44;
    return {
      bounds: box(100 - brim, base - ch, 100 + brim, base + 5),
      node: (c) => (
        <g>
          <rect x={100 - cw / 2} y={base - ch} width={cw} height={ch} rx="4" fill={c.main} stroke={INK} stroke-width="2.5" />
          <rect x={100 - cw / 2} y={base - 11} width={cw} height="8" fill={c.accent} />
          <ellipse cx="100" cy={base} rx={brim} ry="5" fill={c.main} stroke={INK} stroke-width="2.5" />
        </g>
      )
    };
  }
});

wearStyles.register('crown', {
  slot: 'hat',
  place(a) {
    const b = a.headTop + 10;
    const w = a.headWidth * 0.62;
    const h = a.headWidth * 0.34;
    const x0 = 100 - w / 2;
    const pts = [[0, 0], [0, -0.6], [0.17, -0.3], [0.33, -1], [0.5, -0.4], [0.67, -1], [0.83, -0.3], [1, -0.6], [1, 0]]
      .map(([px, py]) => `${x0 + px * w},${b + py * h}`)
      .join(' ');
    return {
      bounds: box(x0, b - h, x0 + w, b),
      node: (c) => (
        <g>
          <polygon points={pts} fill={c.main} stroke={INK} stroke-width="2.5" stroke-linejoin="round" />
          <circle cx="100" cy={b - h * 0.3} r="4.5" fill={c.accent} stroke={INK} stroke-width="1.5" />
        </g>
      )
    };
  }
});

wearStyles.register('cap', {
  slot: 'hat',
  place(a) {
    const b = a.headTop + 10;
    const w = a.headWidth * 0.8;
    const h = a.headWidth * 0.34;
    const x0 = 100 - w / 2;
    const x1 = 100 + w / 2;
    return {
      bounds: box(x0 - 4, b - h, x1 + 4, b + 9),
      node: (c) => (
        <g>
          <path d={`M${x0} ${b} C${x0} ${b - h * 1.35} ${x1} ${b - h * 1.35} ${x1} ${b}Z`} fill={c.main} stroke={INK} stroke-width="2.5" stroke-linejoin="round" />
          <path d={`M${100 - 2} ${b - h} Q${100 - 6} ${b - h * 0.4} ${100 - 4} ${b}`} stroke={c.trim} stroke-width="2.5" fill="none" />
          <path d={`M${x0 - 4} ${b} Q100 ${b + 11} ${x1 + 4} ${b} Q100 ${b - 1} ${x0 - 4} ${b}Z`} fill={c.accent} stroke={INK} stroke-width="2.5" stroke-linejoin="round" />
        </g>
      )
    };
  }
});

wearStyles.register('partyHat', {
  slot: 'hat',
  place(a) {
    const b = a.headTop + 9;
    const w = a.headWidth * 0.42;
    // Tall bodies have little room above the head: the cone shrinks instead of leaving the picture.
    const h = Math.min(a.headWidth * 0.52, b - 6 - 12);
    return {
      bounds: box(100 - w / 2, b - h - 6, 100 + w / 2, b),
      node: (c) => (
        <g>
          <polygon points={`${100 - w / 2},${b} 100,${b - h} ${100 + w / 2},${b}`} fill={c.main} stroke={INK} stroke-width="2.5" stroke-linejoin="round" />
          <path d={`M${100 - w * 0.3} ${b - h * 0.35} L${100 + w * 0.3} ${b - h * 0.35} M${100 - w * 0.18} ${b - h * 0.68} L${100 + w * 0.18} ${b - h * 0.68}`} stroke={c.accent} stroke-width="4" stroke-linecap="round" />
          <circle cx="100" cy={b - h} r="5.5" fill={c.trim} stroke={INK} stroke-width="1.5" />
        </g>
      )
    };
  }
});

wearStyles.register('beanie', {
  slot: 'hat',
  place(a) {
    const b = a.headTop + 11;
    const w = a.headWidth * 0.74;
    const h = a.headWidth * 0.36;
    const x0 = 100 - w / 2;
    const x1 = 100 + w / 2;
    return {
      bounds: box(x0, b - h - 7, x1, b + 1),
      node: (c) => (
        <g>
          <path d={`M${x0} ${b} C${x0} ${b - h * 1.4} ${x1} ${b - h * 1.4} ${x1} ${b}Z`} fill={c.main} stroke={INK} stroke-width="2.5" stroke-linejoin="round" />
          <rect x={x0 - 1} y={b - 9} width={w + 2} height="10" rx="5" fill={c.accent} stroke={INK} stroke-width="2.5" />
          <circle cx="100" cy={b - h - 1} r="6" fill={c.trim} stroke={INK} stroke-width="2" />
        </g>
      )
    };
  }
});

// ---- glasses: the lenses are centred on the eyes, never on the mouth ----------------------------

const lensRadius = (a: { eyeDX: number; eyeCover: number }) => Math.min(a.eyeDX - 1, a.eyeCover + 4);
const lensesOf = (a: { eyeDX: number; eyeY: number; eyeCover: number }): Lens[] => {
  const r = lensRadius(a);
  return [
    { cx: 100 - a.eyeDX, cy: a.eyeY, r },
    { cx: 100 + a.eyeDX, cy: a.eyeY, r }
  ];
};

function glasses(kind: 'round' | 'sun' | 'nerd' | 'goggles'): WearStyle {
  return {
    slot: 'glasses',
    place(a): Placed {
      const [l, r] = lensesOf(a);
      const reach = a.eyeDX + l.r + (kind === 'goggles' ? 14 : 8);
      const y = a.eyeY;
      return {
        bounds: box(100 - reach - 1, y - l.r - 3, 100 + reach + 1, y + l.r + 3),
        lenses: [l, r],
        node: (c) => {
          const dark = kind === 'sun';
          const fill = dark ? c.accent : '#FFFFFF';
          const op = dark ? 0.92 : 0.28;
          const sw = kind === 'goggles' ? 6 : 3.5;
          const lens = (cx: number) =>
            kind === 'nerd' ? (
              <rect x={cx - l.r} y={y - l.r} width={l.r * 2} height={l.r * 2} rx="6" fill={fill} fill-opacity={op} stroke={c.main} stroke-width={sw} />
            ) : (
              <circle cx={cx} cy={y} r={l.r} fill={fill} fill-opacity={op} stroke={c.main} stroke-width={sw} />
            );
          return (
            <g>
              {kind === 'goggles' && <path d={`M${100 - reach} ${y} H${l.cx - l.r} M${r.cx + r.r} ${y} H${100 + reach}`} stroke={c.accent} stroke-width="8" stroke-linecap="round" />}
              {kind !== 'goggles' && <path d={`M${l.cx - l.r} ${y - 2} L${100 - reach} ${y - 5} M${r.cx + r.r} ${y - 2} L${100 + reach} ${y - 5}`} stroke={c.main} stroke-width="3" stroke-linecap="round" />}
              <path d={`M${l.cx + l.r} ${y} Q100 ${y - 8} ${r.cx - r.r} ${y}`} stroke={c.main} stroke-width={kind === 'goggles' ? 6 : 3.5} fill="none" stroke-linecap="round" />
              {lens(l.cx)}
              {lens(r.cx)}
              {kind !== 'sun' && <path d={`M${l.cx - l.r * 0.5} ${y - l.r * 0.45} q4 -4 9 -4 M${r.cx - r.r * 0.5} ${y - r.r * 0.45} q4 -4 9 -4`} stroke="#fff" stroke-width="2.5" fill="none" stroke-linecap="round" opacity=".85" />}
            </g>
          );
        }
      };
    }
  };
}
wearStyles.register('roundGlasses', glasses('round'));
wearStyles.register('sunglasses', glasses('sun'));
wearStyles.register('nerdGlasses', glasses('nerd'));
wearStyles.register('goggles', glasses('goggles'));

// ---- neck: fills the space between the mouth and the feet; no room, no item ---------------------

/** The band of body between the lowest point of the mouth and the feet. */
const neckBand = (a: { mouthBottom: number; feetY: number }) => ({ top: a.mouthBottom + 4, bottom: a.feetY - 7 });
const MIN_NECK = 14;

wearStyles.register('bow', {
  slot: 'neck',
  place(a) {
    const { top, bottom } = neckBand(a);
    const room = bottom - top;
    if (room < MIN_NECK) return null;
    const h = Math.min(room, 26);
    const w = Math.min(h * 2.4, a.neckWidth * 0.8);
    const cy = top + h / 2 + (room - h) / 2;
    return {
      bounds: box(100 - w / 2, cy - h / 2, 100 + w / 2, cy + h / 2),
      node: (c) => (
        <g stroke={INK} stroke-width="2" stroke-linejoin="round">
          <path d={`M100 ${cy} L${100 - w / 2} ${cy - h / 2} Q${100 - w / 2 + 5} ${cy} ${100 - w / 2} ${cy + h / 2}Z`} fill={c.main} />
          <path d={`M100 ${cy} L${100 + w / 2} ${cy - h / 2} Q${100 + w / 2 - 5} ${cy} ${100 + w / 2} ${cy + h / 2}Z`} fill={c.main} />
          <rect x={100 - h * 0.16} y={cy - h * 0.22} width={h * 0.32} height={h * 0.44} rx="3" fill={c.accent} />
        </g>
      )
    };
  }
});

wearStyles.register('scarf', {
  slot: 'neck',
  place(a) {
    const { top, bottom } = neckBand(a);
    const room = bottom - top;
    if (room < MIN_NECK) return null;
    const bandH = Math.min(room * 0.62, 18);
    const tailH = Math.min(room - bandH * 0.5, bandH + 8);
    const w = a.neckWidth;
    return {
      bounds: box(100 - w / 2, top, 100 + w / 2, top + bandH * 0.5 + tailH),
      node: (c) => (
        <g stroke={INK} stroke-width="2" stroke-linejoin="round">
          <rect x={100 + w * 0.12} y={top + bandH * 0.5} width="13" height={tailH} rx="4" fill={c.main} />
          <rect x={100 + w * 0.12} y={top + bandH * 0.5 + tailH - 5} width="13" height="5" rx="2" fill={c.accent} />
          <rect x={100 - w / 2} y={top} width={w} height={bandH} rx={bandH / 2} fill={c.main} />
          <path d={`M${100 - w * 0.3} ${top + 2} v${bandH - 4} M${100 - w * 0.05} ${top + 2} v${bandH - 4} M${100 + w * 0.2} ${top + 2} v${bandH - 4}`} stroke={c.accent} stroke-width="3" fill="none" />
        </g>
      )
    };
  }
});

wearStyles.register('necklace', {
  slot: 'neck',
  place(a) {
    const { top, bottom } = neckBand(a);
    const room = bottom - top;
    if (room < MIN_NECK) return null;
    const half = a.neckWidth * 0.4;
    const depth = room * 0.7;
    const r = Math.min(7, room * 0.28);
    return {
      bounds: box(100 - half, top, 100 + half, top + depth + r),
      node: (c) => (
        <g>
          <path d={`M${100 - half} ${top} Q100 ${top + depth * 2} ${100 + half} ${top}`} stroke={c.trim} stroke-width="3" fill="none" stroke-linecap="round" />
          <circle cx="100" cy={top + depth} r={r} fill={c.main} stroke={INK} stroke-width="1.8" />
          <circle cx={100 - r * 0.3} cy={top + depth - r * 0.3} r={r * 0.25} fill="#fff" opacity=".8" />
        </g>
      )
    };
  }
});
