import { shop, spotScreen } from '../catalog';
import type { RoomState } from '../types';
import { Art } from './furniture';

/** One unit of room size is 0.4 of the mentor's height, so furniture grows and shrinks with the mentor. */
export const ROOM_UNIT = 0.4;

export function roomStyle(rm: RoomState, size: number) {
  const theme = shop.theme(rm.theme ?? '') ?? shop.themes()[0];
  const geo = shop.geometry();
  return { '--wall': theme.wall, '--floor': theme.floor, '--hz': `${geo.horizon}%`, '--u': `${size * ROOM_UNIT}px` } as Record<string, string>;
}

/** Where a piece of furniture sits and how big it is, as inline style. */
export function itemBox(d: { w: number; h: number }, kind: 'wall' | 'floor', p: { x: number; y: number }) {
  return { left: `${p.x}%`, top: `${p.y}%`, width: `calc(var(--u) * ${d.w})`, height: `calc(var(--u) * ${d.h})`, transform: kind === 'wall' ? 'translate(-50%, -50%)' : 'translate(-50%, -100%)' };
}

interface Props {
  rm: RoomState;
  /** Tapping the fridge or the closet (the store opens them; the home room just shows them). */
  onFridge?: () => void;
  onCloset?: () => void;
  /** The store draws the furniture itself, because it can be dragged. */
  items?: boolean;
}

/** The room as the child decorated it. The home screen and the store draw the same one. */
export function RoomLayers({ rm, onFridge, onCloset, items = true }: Props) {
  const geo = shop.geometry();
  const Fridge = onFridge ? 'button' : 'div';
  const Closet = onCloset ? 'button' : 'div';
  return (
    <>
      <div class="sr-wall" />
      <div class="sr-floor" />
      <div class="sr-base" />
      <div class="sr-curtain l" aria-hidden="true" />
      <div class="sr-curtain r" aria-hidden="true" />
      <div class="sr-window" aria-hidden="true">
        <i /><i /><i /><i />
      </div>
      <Fridge class="sr-furn fridge" aria-label="מקרר" onClick={onFridge}>
        <Art id="fridge" />
      </Fridge>
      <Closet class="sr-furn closet" aria-label="ארון המשחקים" onClick={onCloset}>
        <Art id="closet" />
      </Closet>
      {items &&
        shop.spots().map((s) => {
          const d = rm.spots[s.id] ? shop.decorItem(rm.spots[s.id]!) : undefined;
          if (!d) return null;
          return (
            <span key={s.id} class={`sr-item ${s.kind}`} style={itemBox(d, s.kind, spotScreen(s, geo))} aria-label={d.name}>
              <Art id={d.id} fallback={d.icon} />
            </span>
          );
        })}
    </>
  );
}
