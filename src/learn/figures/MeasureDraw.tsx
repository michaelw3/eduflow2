/** Drawings shared by measurement figures and the measurement Learn widget. */

export function Clock({ h, m, size = 150 }: { h: number; m: number; size?: number }) {
  const c = 50;
  const ma = (m / 60) * 2 * Math.PI, ha = (((h % 12) + m / 60) / 12) * 2 * Math.PI;
  const hand = (a: number, l: number) => [c + l * Math.sin(a), c - l * Math.cos(a)];
  const [mx, my] = hand(ma, 36), [hx, hy] = hand(ha, 23);
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} aria-label="שעון">
      <circle cx={c} cy={c} r="46" fill="#fff" stroke="#3B2E8C" stroke-width="3" />
      {Array.from({ length: 60 }, (_, i) => {
        const a = (i / 60) * 2 * Math.PI;
        const big = i % 5 === 0;
        const [x1, y1] = hand(a, big ? 39 : 42), [x2, y2] = hand(a, 44);
        return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#3B2E8C" stroke-width={big ? 1.6 : 0.6} />;
      })}
      {Array.from({ length: 12 }, (_, i) => {
        const [x, y] = hand(((i + 1) / 12) * 2 * Math.PI, 32);
        return <text key={i} x={x} y={y + 3.5} font-size="10" font-weight="800" text-anchor="middle" fill="#3B2E8C">{i + 1}</text>;
      })}
      <line x1={c} y1={c} x2={hx} y2={hy} stroke="#FF8A3D" stroke-width="4.5" stroke-linecap="round" />
      <line x1={c} y1={c} x2={mx} y2={my} stroke="#5B3FD9" stroke-width="3" stroke-linecap="round" />
      <circle cx={c} cy={c} r="3" fill="#3B2E8C" />
    </svg>
  );
}

export function Ruler({ a, b, max, lit }: { a: number; b: number; max: number; lit?: number }) {
  const W = 320, pad = 14;
  const x = (v: number) => pad + (v / max) * (W - pad * 2);
  return (
    <svg viewBox={`0 0 ${W} 96`} width="100%" style={{ maxWidth: '420px' }} aria-label="סרגל">
      <rect x={x(a)} y="12" width={x(b) - x(a)} height="16" rx="5" fill="#FFD166" stroke="#C28B00" stroke-width="1.5" />
      <polygon points={`${x(b)},12 ${x(b) + 12},20 ${x(b)},28`} fill="#F4A261" stroke="#C28B00" stroke-width="1.5" />
      <rect x={pad - 8} y="40" width={W - pad * 2 + 16} height="44" rx="6" fill="#F7F3E8" stroke="#B9A77A" stroke-width="1.5" />
      {Array.from({ length: max * 2 + 1 }, (_, i) => {
        const v = i / 2;
        const whole = i % 2 === 0;
        return <line key={i} x1={x(v)} y1="40" x2={x(v)} y2={whole ? 56 : 49} stroke={lit !== undefined && v > a && v <= a + lit && whole ? '#FF8A3D' : '#5A4A20'} stroke-width={whole ? 1.6 : 1} />;
      })}
      {Array.from({ length: max + 1 }, (_, v) => (
        <text key={v} x={x(v)} y="72" font-size={max > 15 ? 9 : 11} font-weight="700" text-anchor="middle" fill="#5A4A20">{v}</text>
      ))}
      <line x1={x(a)} y1="28" x2={x(a)} y2="44" stroke="#C28B00" stroke-dasharray="2 2" />
      <line x1={x(b)} y1="28" x2={x(b)} y2="44" stroke="#C28B00" stroke-dasharray="2 2" />
    </svg>
  );
}

const COIN_STYLE: Record<string, { fill: string; ring: string; note?: boolean }> = {
  '0.1': { fill: '#E6B655', ring: '#B88A2A' }, '0.5': { fill: '#E6B655', ring: '#B88A2A' },
  '1': { fill: '#D9DDE3', ring: '#9AA3AF' }, '2': { fill: '#D9DDE3', ring: '#9AA3AF' }, '5': { fill: '#D9DDE3', ring: '#9AA3AF' },
  '10': { fill: '#F2D27A', ring: '#C9A33D' }, '20': { fill: '#F6A6A0', ring: '#C9625A', note: true }, '50': { fill: '#A8D8A0', ring: '#5E9E54', note: true },
  '100': { fill: '#F7C98B', ring: '#C78B3A', note: true }, '200': { fill: '#B7C8F5', ring: '#5D78C7', note: true }
};

export function Coins({ coins, lit }: { coins: number[]; lit?: number }) {
  return (
    <div class="coins" dir="ltr">
      {coins.map((c, i) => {
        const st = COIN_STYLE[String(c)] ?? COIN_STYLE['1'];
        const label = c < 1 ? `${Math.round(c * 100)} אג׳` : `${c} ₪`;
        return (
          <span key={i} class={`coin${st.note ? ' note' : ''}${lit !== undefined && i < lit ? ' lit' : ''}`} style={{ background: st.fill, borderColor: st.ring }}>
            {label}
          </span>
        );
      })}
    </div>
  );
}
