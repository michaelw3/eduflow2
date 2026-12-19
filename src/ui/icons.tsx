import type { JSX } from 'preact';

/** Stroke icons used across the app (24 x 24). */
const paths: Record<string, JSX.Element> = {
  home: (<><path d="M3 11l9-7 9 7v9H3z" /><path d="M10 20v-6h4v6" /></>),
  map: (<><path d="M9 4L3 6v14l6-2 6 2 6-2V4l-6 2z" /><path d="M9 4v14M15 6v14" /></>),
  games: (<><rect x="2" y="7" width="20" height="11" rx="5" /><path d="M7 11v3M5.5 12.5h3" /><circle cx="16" cy="11.5" r="1" /><circle cx="18" cy="13.5" r="1" /></>),
  store: (<><path d="M4 8h16l-1 12H5z" /><path d="M9 8a3 3 0 0 1 6 0" /></>),
  lock: (<><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></>),
  soundOn: (<><path d="M4 9v6h4l5 4V5L8 9z" /><path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11" /></>),
  soundOff: (<><path d="M4 9v6h4l5 4V5L8 9z" /><path d="M17 9l5 6M22 9l-5 6" /></>),
  back: (<path d="M9 6l6 6-6 6" />),
  next: (<path d="M15 6l-6 6 6 6" />),
  clock: (<><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>),
  eye: (<><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></>),
  eyeOff: (<><path d="M3 3l18 18" /><path d="M10.6 5.1A10 10 0 0 1 12 5c6 0 10 7 10 7a17 17 0 0 1-3.2 3.9M6.1 6.6C3.6 8.3 2 12 2 12s4 7 10 7a9.6 9.6 0 0 0 4.3-1" /></>),
  plus: (<path d="M12 5v14M5 12h14" />),
  user: (<><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></>),
  key: (<><circle cx="8" cy="15" r="4" /><path d="M11 12l9-9M17 6l3 3M15 8l2 2" /></>),
  trash: (<><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" /></>),
  info: (<><circle cx="12" cy="12" r="9" /><path d="M12 11v6M12 7.5v.5" /></>),
  swap: (<><path d="M4 8h13l-3-3M20 16H7l3 3" /></>),
  check: (<path d="M5 12l5 5 9-10" />)
};

export function Icon({ name, size = 24, color = 'currentColor' }: { name: keyof typeof paths | string; size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      {paths[name]}
    </svg>
  );
}

export function CoinIcon({ size = 20 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" aria-hidden="true">
      <circle cx="10" cy="10" r="9" fill="#FFC23D" stroke="#C98A00" stroke-width="1.5" />
      <path d="M10 5l1.5 3.2 3.4.4-2.5 2.3.7 3.4L10 12.6 6.9 14.3l.7-3.4-2.5-2.3 3.4-.4z" fill="#8A5A00" />
    </svg>
  );
}

export function TicketIcon({ size = 20 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="#E0457B" stroke-width="2" aria-hidden="true">
      <path d="M3 10a2 2 0 0 0 0 4v4h18v-4a2 2 0 0 0 0-4V6H3z" />
    </svg>
  );
}

export function FlameIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="#FF7A1A" aria-hidden="true">
      <path d="M12 2c1 4 6 6 6 12a6 6 0 0 1-12 0c0-3 2-5 3-6 0 2 1 3 2 3 0-3-1-6 1-9z" />
    </svg>
  );
}
