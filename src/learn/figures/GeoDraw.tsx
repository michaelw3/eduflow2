import { ptsFromString, type Pt } from '../generators/geoShapes';

export interface GeoDrawProps {
  pts?: string;
  /** Side labels, "|" separated, side i = from point i to point i+1. */
  labels?: string;
  /** Corner labels, "|" separated. */
  angles?: string;
  rightAngles?: boolean;
  /** Learn widget highlights: how many corners / sides are lit. */
  litCorners?: number;
  litSides?: number;
  heightLabel?: string;
  circle?: number;
  radius?: string;
  diameter?: string;
  angle?: { deg: number; turn: number; square?: boolean };
  grid?: { w: number; h: number; cw: number; ch: number; filled?: number };
  box?: { l: number; w: number; h: number; layers?: number };
}

const INK = '#3B2E8C', FILL = '#E9E3FF', LIT = '#FF8A3D', GOOD = '#3CC4A8';
const centroid = (pts: Pt[]): Pt => [pts.reduce((s, p) => s + p[0], 0) / pts.length, pts.reduce((s, p) => s + p[1], 0) / pts.length];

/** Draws every geometry picture: polygons with labels, angles, circles, square grids and boxes. */
export function GeoDraw(p: GeoDrawProps) {
  return (
    <svg viewBox="0 0 120 90" width="100%" height="100%" style={{ maxWidth: '380px' }} aria-hidden="true">
      {p.pts && <Poly {...p} />}
      {p.circle && <Circle {...p} />}
      {p.angle && <Angle {...p.angle} />}
      {p.grid && <Grid {...p.grid} />}
      {p.box && <Box {...p.box} />}
    </svg>
  );
}

function Poly(p: GeoDrawProps) {
  const pts = ptsFromString(p.pts!);
  const c = centroid(pts);
  const labels = p.labels?.split('|') ?? [];
  const angles = p.angles?.split('|') ?? [];
  // The height drops from the highest corner (the left one when two are level).
  const top = pts.reduce((a, b) => (b[1] < a[1] - 0.5 || (Math.abs(b[1] - a[1]) <= 0.5 && b[0] < a[0]) ? b : a), pts[0]);
  const bottom = Math.max(...pts.map((q) => q[1]));
  return (
    <g>
      <polygon points={p.pts} fill={FILL} stroke={INK} stroke-width="1.8" stroke-linejoin="round" />
      {pts.map((a, i) => {
        const b = pts[(i + 1) % pts.length];
        const lit = (p.litSides ?? 0) > i;
        return lit ? <line key={`s${i}`} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke={LIT} stroke-width="3.5" stroke-linecap="round" /> : null;
      })}
      {labels.map((t, i) => {
        if (!t) return null;
        const a = pts[i], b = pts[(i + 1) % pts.length];
        if (!a || !b) return null;
        const m: Pt = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
        const dx = m[0] - c[0], dy = m[1] - c[1];
        const len = Math.hypot(dx, dy) || 1;
        return <text key={`l${i}`} x={m[0] + (dx / len) * 7} y={m[1] + (dy / len) * 7 + 2} font-size="6" font-weight="700" fill={INK} text-anchor="middle">{t}</text>;
      })}
      {angles.map((t, i) => {
        const a = pts[i];
        if (!a || !t) return null;
        const dx = c[0] - a[0], dy = c[1] - a[1];
        const len = Math.hypot(dx, dy) || 1;
        return <text key={`a${i}`} x={a[0] + (dx / len) * 11} y={a[1] + (dy / len) * 11 + 2} font-size="6" font-weight="800" fill={t === '?' ? LIT : INK} text-anchor="middle">{t}</text>;
      })}
      {p.rightAngles && pts.length === 4 && pts.map((a, i) => {
        const b = pts[(i + 1) % 4], d = pts[(i + 3) % 4];
        const u = (q: Pt): Pt => { const l = Math.hypot(q[0] - a[0], q[1] - a[1]) || 1; return [((q[0] - a[0]) / l) * 4, ((q[1] - a[1]) / l) * 4]; };
        const [ux, uy] = u(b), [vx, vy] = u(d);
        return <path key={`r${i}`} d={`M${a[0] + ux} ${a[1] + uy} L${a[0] + ux + vx} ${a[1] + uy + vy} L${a[0] + vx} ${a[1] + vy}`} fill="none" stroke={INK} stroke-width="0.8" />;
      })}
      {p.heightLabel && (
        <g>
          <line x1={top[0]} y1={top[1]} x2={top[0]} y2={bottom} stroke={LIT} stroke-width="1.4" stroke-dasharray="3 2" />
          <text x={top[0] + 3} y={(top[1] + bottom) / 2} font-size="6" font-weight="700" fill={LIT}>{p.heightLabel}</text>
        </g>
      )}
      {pts.map((a, i) => ((p.litCorners ?? 0) > i ? (
        <g key={`c${i}`}>
          <circle cx={a[0]} cy={a[1]} r="3.4" fill={LIT} stroke="#fff" stroke-width="1" />
          <text x={a[0]} y={a[1] + 1.8} font-size="4.6" font-weight="800" fill="#fff" text-anchor="middle">{i + 1}</text>
        </g>
      ) : null))}
    </g>
  );
}

function Circle(p: GeoDrawProps) {
  const r = p.circle!;
  return (
    <g>
      <circle cx="60" cy="45" r={r} fill={FILL} stroke={INK} stroke-width="1.8" />
      <circle cx="60" cy="45" r="1.4" fill={INK} />
      {p.radius && (
        <g>
          <line x1="60" y1="45" x2={60 + r} y2="45" stroke={LIT} stroke-width="1.8" />
          <text x={60 + r / 2} y="41" font-size="6" font-weight="700" fill={LIT} text-anchor="middle">{p.radius}</text>
        </g>
      )}
      {p.diameter && (
        <g>
          <line x1={60 - r} y1="45" x2={60 + r} y2="45" stroke={GOOD} stroke-width="1.8" />
          <text x="60" y="53" font-size="6" font-weight="700" fill="#1E8A70" text-anchor="middle">{p.diameter}</text>
        </g>
      )}
    </g>
  );
}

function Angle({ deg, turn, square }: { deg: number; turn: number; square?: boolean }) {
  const v: Pt = [60, 50];
  const L = 38;
  const a1 = (-turn * Math.PI) / 180, a2 = (-(turn + deg) * Math.PI) / 180;
  const end = (a: number, l = L): Pt => [v[0] + l * Math.cos(a), v[1] + l * Math.sin(a)];
  const [x1, y1] = end(a1), [x2, y2] = end(a2);
  const [s1x, s1y] = end(a1, 12), [s2x, s2y] = end(a2, 12);
  const large = deg > 180 ? 1 : 0;
  // Turn the whole angle so its bisector points up-ish and both rays stay in the box.
  return (
    <g>
      <line x1={v[0]} y1={v[1]} x2={x1} y2={y1} stroke={INK} stroke-width="2.2" stroke-linecap="round" />
      <line x1={v[0]} y1={v[1]} x2={x2} y2={y2} stroke={INK} stroke-width="2.2" stroke-linecap="round" />
      {deg === 90 ? (
        <path d={`M${end(a1, 8).join(' ')} L${v[0] + 8 * (Math.cos(a1) + Math.cos(a2))} ${v[1] + 8 * (Math.sin(a1) + Math.sin(a2))} L${end(a2, 8).join(' ')}`} fill="none" stroke={LIT} stroke-width="1.6" />
      ) : (
        <path d={`M${s1x} ${s1y} A12 12 0 ${large} 0 ${s2x} ${s2y}`} fill="none" stroke={LIT} stroke-width="1.6" />
      )}
      {square && deg !== 90 && (
        <path d={`M${end(a1, 14).join(' ')} L${v[0] + 14 * (Math.cos(a1) + Math.cos(a1 - Math.PI / 2))} ${v[1] + 14 * (Math.sin(a1) + Math.sin(a1 - Math.PI / 2))} L${end(a1 - Math.PI / 2, 14).join(' ')}`} fill="none" stroke={GOOD} stroke-width="1.4" stroke-dasharray="2 1.5" />
      )}
      <circle cx={v[0]} cy={v[1]} r="1.8" fill={INK} />
    </g>
  );
}

function Grid({ w, h, cw, ch, filled }: { w: number; h: number; cw: number; ch: number; filled?: number }) {
  const cols = w + 2, rows = h + 2;
  const s = Math.min(112 / cols, 84 / rows);
  const ox = (120 - cols * s) / 2, oy = (90 - rows * s) / 2;
  const cells: Pt[] = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (!(x >= w - cw && y < ch)) cells.push([x, y]);
  return (
    <g>
      {Array.from({ length: cols * rows }, (_, i) => (
        <rect key={i} x={ox + (i % cols) * s} y={oy + Math.floor(i / cols) * s} width={s} height={s} fill="#fff" stroke="#D9D3F5" stroke-width="0.5" />
      ))}
      {cells.map(([x, y], i) => (
        <rect key={`c${i}`} x={ox + (x + 1) * s} y={oy + (y + 1) * s} width={s} height={s} fill={filled === undefined ? '#C9BEFF' : i < filled ? GOOD : FILL} stroke={INK} stroke-width="0.7" />
      ))}
    </g>
  );
}

function Box({ l, w, h, layers }: { l: number; w: number; h: number; layers?: number }) {
  const dx = 0.5, dy = 0.35;
  const k = Math.min(100 / (l + w * dx), 78 / (h + w * dy));
  const ox = (120 - (l + w * dx) * k) / 2, oy = 90 - (90 - (h + w * dy) * k) / 2;
  const P = (x: number, y: number, z: number): string => `${ox + (x + z * dx) * k},${oy - (y + z * dy) * k}`;
  const shown = layers ?? h;
  return (
    <g stroke={INK} stroke-width="0.8" stroke-linejoin="round">
      <polygon points={`${P(0, 0, 0)} ${P(l, 0, 0)} ${P(l, h, 0)} ${P(0, h, 0)}`} fill="#fff" stroke-dasharray={layers !== undefined ? '2 1.5' : undefined} />
      {shown > 0 && (
        <g>
          <polygon points={`${P(0, 0, 0)} ${P(l, 0, 0)} ${P(l, shown, 0)} ${P(0, shown, 0)}`} fill="#C9BEFF" />
          <polygon points={`${P(0, shown, 0)} ${P(l, shown, 0)} ${P(l, shown, w)} ${P(0, shown, w)}`} fill={FILL} />
          <polygon points={`${P(l, 0, 0)} ${P(l, 0, w)} ${P(l, shown, w)} ${P(l, shown, 0)}`} fill="#B5A8F5" />
          {Array.from({ length: l - 1 }, (_, i) => <line key={`x${i}`} x1={P(i + 1, 0, 0).split(',')[0]} y1={P(i + 1, 0, 0).split(',')[1]} x2={P(i + 1, shown, 0).split(',')[0]} y2={P(i + 1, shown, 0).split(',')[1]} stroke-width="0.4" />)}
          {Array.from({ length: shown - 1 }, (_, i) => <line key={`y${i}`} x1={P(0, i + 1, 0).split(',')[0]} y1={P(0, i + 1, 0).split(',')[1]} x2={P(l, i + 1, 0).split(',')[0]} y2={P(l, i + 1, 0).split(',')[1]} stroke-width="0.4" />)}
        </g>
      )}
      <text x={P(l / 2, 0, 0).split(',')[0]} y={Number(P(l / 2, 0, 0).split(',')[1]) + 6} font-size="6" font-weight="700" fill={INK} stroke="none" text-anchor="middle">{l}</text>
      <text x={Number(P(l, 0, w / 2).split(',')[0]) + 4} y={Number(P(l, 0, w / 2).split(',')[1]) + 3} font-size="6" font-weight="700" fill={INK} stroke="none">{w}</text>
      <text x={Number(P(0, h / 2, 0).split(',')[0]) - 4} y={P(0, h / 2, 0).split(',')[1]} font-size="6" font-weight="700" fill={INK} stroke="none" text-anchor="end">{h}</text>
    </g>
  );
}
