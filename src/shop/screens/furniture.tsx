/** Drawn furniture and room pieces. Art is looked up by item id; an item with no art here falls back to its emoji, so a new pack item still works. */
import type { JSX } from 'preact';

const ART: Record<string, string> = {
  sofa: '<svg viewBox="0 0 110 62"><rect x="8" y="8" width="94" height="34" rx="14" fill="#5aa7e0"/><rect x="2" y="26" width="24" height="30" rx="10" fill="#3f8fcb"/><rect x="84" y="26" width="24" height="30" rx="10" fill="#3f8fcb"/><rect x="20" y="30" width="70" height="24" rx="8" fill="#7ec0ee"/><rect x="14" y="54" width="8" height="8" rx="3" fill="#7a5230"/><rect x="88" y="54" width="8" height="8" rx="3" fill="#7a5230"/></svg>',
  plant: '<svg viewBox="0 0 50 70"><path d="M25 44C10 40 6 24 10 10c12 4 18 14 15 34z" fill="#4fae6b"/><path d="M25 44C40 38 46 22 40 8c-12 6-18 16-15 36z" fill="#6cc785"/><path d="M25 44C22 30 24 18 25 4c4 12 4 26 0 40z" fill="#3f9a5c"/><path d="M12 44h26l-4 24H16z" fill="#c9714a"/><rect x="10" y="40" width="30" height="7" rx="3" fill="#dd8a62"/></svg>',
  basket: '<svg viewBox="0 0 64 46"><ellipse cx="32" cy="12" rx="22" ry="8" fill="#f2f2f2"/><ellipse cx="22" cy="10" rx="9" ry="6" fill="#fff"/><path d="M6 14h52l-6 28H12z" fill="#d9a35c"/><path d="M10 22h44M12 30h40M14 38h36" stroke="#b9823e" stroke-width="3"/></svg>',
  chair: '<svg viewBox="0 0 50 72"><rect x="10" y="4" width="30" height="34" rx="6" fill="#e8955a"/><rect x="6" y="36" width="38" height="10" rx="4" fill="#cf7b43"/><rect x="9" y="46" width="6" height="24" rx="2" fill="#8c5a30"/><rect x="35" y="46" width="6" height="24" rx="2" fill="#8c5a30"/></svg>',
  painting: '<svg viewBox="0 0 64 52"><rect x="2" y="2" width="60" height="48" rx="4" fill="#b78548"/><rect x="8" y="8" width="48" height="36" fill="#9fd6f5"/><path d="M8 44l16-18 12 12 8-8 12 14z" fill="#5bb07a"/><circle cx="44" cy="19" r="5" fill="#ffd45e"/></svg>',
  clock: '<svg viewBox="0 0 52 52"><circle cx="26" cy="26" r="23" fill="#fff" stroke="#8a6bd1" stroke-width="5"/><path d="M26 12v15l9 6" stroke="#2c2c54" stroke-width="3.5" fill="none" stroke-linecap="round"/><circle cx="26" cy="26" r="2.5" fill="#2c2c54"/></svg>',
  map: '<svg viewBox="0 0 72 52"><rect x="2" y="4" width="68" height="44" rx="4" fill="#f4e3b8" stroke="#c9a85f" stroke-width="3"/><path d="M12 36c10-14 18 4 28-8s14 2 20-8" stroke="#e2574c" stroke-width="3" fill="none" stroke-dasharray="5 4"/><path d="M52 14l6 6m0-6l-6 6" stroke="#e2574c" stroke-width="3"/></svg>',
  fridge: '<svg viewBox="0 0 60 92"><rect x="4" y="2" width="52" height="88" rx="8" fill="#EEF2F7" stroke="#B7C3D4" stroke-width="3"/><line x1="4" y1="36" x2="56" y2="36" stroke="#B7C3D4" stroke-width="3"/><rect x="44" y="12" width="5" height="16" rx="2.5" fill="#8FA1B8"/><rect x="44" y="46" width="5" height="24" rx="2.5" fill="#8FA1B8"/></svg>',
  closet: '<svg viewBox="0 0 60 92"><rect x="4" y="2" width="52" height="88" rx="6" fill="#C9965E" stroke="#8E5F2C" stroke-width="3"/><line x1="30" y1="4" x2="30" y2="88" stroke="#8E5F2C" stroke-width="3"/><circle cx="24" cy="48" r="3" fill="#F3D9A8"/><circle cx="36" cy="48" r="3" fill="#F3D9A8"/></svg>',
};

export const hasArt = (id: string) => id in ART;

/** The drawing of one piece, filling its box. */
export function Art({ id, fallback, style }: { id: string; fallback?: string; style?: JSX.CSSProperties }) {
  const svg = ART[id];
  if (!svg) return <span class="sr-emoji" style={style}>{fallback ?? ''}</span>;
  // The strings above are fixed in this file and never come from user input.
  return <span class="fa" style={style} aria-hidden="true" dangerouslySetInnerHTML={{ __html: svg }} />;
}
