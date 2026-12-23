import { shop, spotScreen } from '../catalog';
import type { RoomState } from '../types';

/** The room as the child decorated it: wall and floor colours, window, fridge, closet and the placed furniture. Static; the home screen and the store both draw it. */
export function roomStyle(rm: RoomState, size: number) {
  const theme = shop.theme(rm.theme ?? '') ?? shop.themes()[0];
  const geo = shop.geometry();
  return { '--wall': theme.wall, '--floor': theme.floor, '--hz': `${geo.horizon}%`, '--u': `${size * 0.3}px` } as Record<string, string>;
}

export function RoomLayers({ rm }: { rm: RoomState }) {
  const geo = shop.geometry();
  return (
    <>
      <div class="sr-wall" />
      <div class="sr-floor" />
      <div class="sr-window" aria-hidden="true">
        <i /><i /><i /><i />
      </div>
      <div class="sr-furn fridge" aria-hidden="true">
        <svg viewBox="0 0 60 92"><rect x="4" y="2" width="52" height="88" rx="8" fill="#EEF2F7" stroke="#B7C3D4" stroke-width="3" /><line x1="4" y1="36" x2="56" y2="36" stroke="#B7C3D4" stroke-width="3" /><rect x="44" y="12" width="5" height="16" rx="2.5" fill="#8FA1B8" /><rect x="44" y="46" width="5" height="24" rx="2.5" fill="#8FA1B8" /></svg>
      </div>
      <div class="sr-furn closet" aria-hidden="true">
        <svg viewBox="0 0 60 92"><rect x="4" y="2" width="52" height="88" rx="6" fill="#C9965E" stroke="#8E5F2C" stroke-width="3" /><line x1="30" y1="4" x2="30" y2="88" stroke="#8E5F2C" stroke-width="3" /><circle cx="24" cy="48" r="3" fill="#F3D9A8" /><circle cx="36" cy="48" r="3" fill="#F3D9A8" /></svg>
      </div>
      {shop.spots().map((s) => {
        const d = rm.spots[s.id] ? shop.decorItem(rm.spots[s.id]!) : undefined;
        if (!d) return null;
        const p = spotScreen(s, geo);
        return (
          <span key={s.id} class={`sr-item ${s.kind}`} style={{ left: `${p.x}%`, top: `${p.y}%`, fontSize: `calc(var(--u) * ${d.size})` }} aria-label={d.name}>
            {d.icon}
          </span>
        );
      })}
    </>
  );
}
