/**
 * Shape data shared by the geometry generator, its question figure and its Learn widget.
 * Points live in a 120 × 90 box. Shapes travel inside question vars as plain strings
 * ("x,y x,y ..."), so hints and widgets can draw exactly what the question showed.
 */
export type Pt = [number, number];

export interface ShapeInfo {
  name: string;
  sides: number;
  /** Lines of symmetry (for the regular / standard drawing). */
  symmetry: number;
}

export const SHAPES: Record<string, ShapeInfo> = {
  triangle: { name: 'משולש', sides: 3, symmetry: 3 },
  isosceles: { name: 'משולש', sides: 3, symmetry: 1 },
  square: { name: 'ריבוע', sides: 4, symmetry: 4 },
  rectangle: { name: 'מלבן', sides: 4, symmetry: 2 },
  rhombus: { name: 'מעוין', sides: 4, symmetry: 2 },
  parallelogram: { name: 'מקבילית', sides: 4, symmetry: 0 },
  trapezoid: { name: 'טרפז', sides: 4, symmetry: 1 },
  pentagon: { name: 'מחומש', sides: 5, symmetry: 5 },
  hexagon: { name: 'משושה', sides: 6, symmetry: 6 },
  octagon: { name: 'מתומן', sides: 8, symmetry: 8 },
  circle: { name: 'עיגול', sides: 0, symmetry: 0 }
};

const C: Pt = [60, 45];

function regular(n: number, r: number): Pt[] {
  return Array.from({ length: n }, (_, i) => {
    const a = -Math.PI / 2 + (2 * Math.PI * i) / n;
    return [r * Math.cos(a), r * Math.sin(a)];
  });
}

/** Points of a shape around the origin, before turning and moving. `v` varies proportions. */
function raw(kind: string, v: number): Pt[] {
  switch (kind) {
    case 'triangle': return regular(3, 40);
    case 'isosceles': return [[0, -38], [22 + v * 4, 30], [-22 - v * 4, 30]];
    case 'square': return [[-30, -30], [30, -30], [30, 30], [-30, 30]];
    case 'rectangle': { const w = 42 + v * 4, h = 22 + v * 2; return [[-w, -h], [w, -h], [w, h], [-w, h]]; }
    case 'rhombus': { const w = 26 + v * 3; return [[0, -38], [w, 0], [0, 38], [-w, 0]]; }
    case 'parallelogram': { const s = 14 + v * 3; return [[-40 + s, -24], [44, -24], [40 - s, 24], [-44, 24]]; }
    case 'trapezoid': { const t = 18 + v * 4; return [[-t, -26], [t, -26], [44, 26], [-44, 26]]; }
    case 'pentagon': return regular(5, 40);
    case 'hexagon': return regular(6, 40);
    case 'octagon': return regular(8, 40);
    default: return [];
  }
}

/** A shape turned by `turn` steps of 45° (or 30° for some), scaled and centred in the box. */
export function shapePoints(kind: string, turn: number, v: number): Pt[] {
  const a = (turn * Math.PI) / 4;
  const pts = raw(kind, v).map(([x, y]): Pt => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)]);
  return fit(pts);
}

/** Scales points to fit the box with a margin, keeping proportions. */
export function fit(pts: Pt[], margin = 14): Pt[] {
  if (!pts.length) return pts;
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  const w = Math.max(...xs) - Math.min(...xs) || 1, h = Math.max(...ys) - Math.min(...ys) || 1;
  const k = Math.min((120 - margin * 2) / w, (90 - margin * 2) / h);
  const cx = (Math.max(...xs) + Math.min(...xs)) / 2, cy = (Math.max(...ys) + Math.min(...ys)) / 2;
  return pts.map(([x, y]): Pt => [round(C[0] + (x - cx) * k), round(C[1] + (y - cy) * k)]);
}

const round = (n: number) => Math.round(n * 10) / 10;
export const ptsToString = (pts: Pt[]) => pts.map((p) => p.join(',')).join(' ');
export const ptsFromString = (s: string): Pt[] => (s ? s.split(' ').map((p) => p.split(',').map(Number) as Pt) : []);

/** A rectangle w × h (in units) drawn to scale inside the box. */
export function rectPoints(w: number, h: number): Pt[] {
  return fit([[0, 0], [w, 0], [w, h], [0, h]], 18);
}

/** A triangle with given angles (degrees) at its first two corners, drawn to scale. */
export function trianglePoints(a: number, b: number): Pt[] {
  const ra = (a * Math.PI) / 180, rb = (b * Math.PI) / 180;
  // Base from (0,0) to (1,0); the apex is where the two rays meet.
  const x = Math.tan(rb) / (Math.tan(ra) + Math.tan(rb));
  const y = x * Math.tan(ra);
  return fit([[0, 0], [1, 0], [x, -y]].map(([px, py]): Pt => [px, py]), 16);
}
