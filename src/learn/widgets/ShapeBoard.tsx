import { GeoDraw } from '../figures/GeoDraw';
import { ptsFromString } from '../generators/geoShapes';
import { num, useActions, widgets, type WidgetProps } from './registry';

/**
 * The shape board: the child taps through a shape. Corners and sides light up one by one with a count,
 * a perimeter adds up side by side, an area fills square by square row by row, an angle is compared
 * with a right-angle corner, a triangle's angles add up to 180, a circle shows radius then diameter,
 * and a box fills layer by layer.
 */
function ShapeBoard(props: WidgetProps) {
  const v = props.vars;
  const show = String(v.show ?? 'corners');
  const pts = String(v.pts ?? '');
  const n = ptsFromString(pts).length;
  const lens = String(v.lens ?? '').split(',').filter(Boolean).map(Number);
  const w = num(v, 'w'), h = num(v, 'h'), cw = num(v, 'cw'), ch = num(v, 'ch');
  const area = w * h - cw * ch;
  const total =
    show === 'corners' || show === 'sides' ? Math.max(1, n) :
    show === 'perimeter' ? lens.length :
    show === 'area' ? Math.max(1, h) :
    show === 'angle' ? 2 :
    show === 'triangle' ? 3 :
    show === 'circle' ? 2 :
    show === 'volume' ? Math.max(1, num(v, 'h')) :
    show === 'triHeight' || show === 'parHeight' ? 2 : 1;
  const say = (k: number): string | number | null => {
    if (show === 'corners' || show === 'sides') return k;
    if (show === 'perimeter') return lens.slice(0, k).reduce((s, x) => s + x, 0);
    if (show === 'area') return Math.min(area, k * w - (k <= ch ? k * cw : ch * cw));
    if (show === 'volume') return k * num(v, 'lw');
    return null;
  };
  const { n: k, act, show: done } = useActions(total, null, props, say);
  let draw;
  let caption = '';
  switch (show) {
    case 'sides':
      draw = <GeoDraw pts={pts} litSides={k} />;
      caption = k ? `${k}` : '';
      break;
    case 'perimeter':
      draw = <GeoDraw pts={pts} litSides={k} labels={lens.map(String).join('|')} rightAngles={lens.length === 4} />;
      caption = k ? lens.slice(0, k).join(' + ') + (k === lens.length ? ` = ${lens.reduce((s, x) => s + x, 0)}` : '') : '';
      break;
    case 'area': {
      const filled = Math.min(area, k * w - Math.min(k, ch) * cw);
      draw = <GeoDraw grid={{ w, h, cw, ch, filled }} />;
      caption = k ? `${filled}` : '';
      break;
    }
    case 'angle': {
      const deg = num(v, 'deg');
      draw = <GeoDraw angle={{ deg, turn: num(v, 'turn'), square: k >= 1 }} />;
      caption = k >= 2 ? `${deg}° · ${String(v.type ?? '')}` : k >= 1 ? '90° ?' : '';
      break;
    }
    case 'triangle': {
      const a = num(v, 'a'), b = num(v, 'b'), c = num(v, 'c');
      const shown = [a, b, c].map((x, i) => (i < k ? `${x}°` : ''));
      draw = <GeoDraw pts={pts} angles={shown.join('|')} litCorners={0} />;
      caption = k ? [a, b, c].slice(0, k).join(' + ') + (k === 3 ? ' = 180' : '') : '';
      break;
    }
    case 'triHeight':
    case 'parHeight':
      draw = <GeoDraw pts={pts} labels={`${num(v, 'b')}||`} heightLabel={k >= 1 ? String(num(v, 'h')) : undefined} />;
      caption = k >= 2 ? `${num(v, 'b')} × ${num(v, 'h')}${show === 'triHeight' ? ' ÷ 2' : ''} = ${show === 'triHeight' ? (num(v, 'b') * num(v, 'h')) / 2 : num(v, 'b') * num(v, 'h')}` : '';
      break;
    case 'circle': {
      const r = num(v, 'r');
      if (!r) {
        // Naming a circle: no measurements, just the round shape with no corners.
        draw = <GeoDraw circle={34} />;
        caption = k ? '0' : '';
        break;
      }
      draw = <GeoDraw circle={34} radius={k >= 1 ? String(r) : undefined} diameter={k >= 2 ? String(2 * r) : undefined} />;
      caption = k >= 2 ? `${r} × 2 = ${2 * r}` : '';
      break;
    }
    case 'volume': {
      const l = num(v, 'l'), bw = num(v, 'w'), bh = num(v, 'h');
      draw = <GeoDraw box={{ l, w: bw, h: bh, layers: k }} />;
      caption = k ? `${k} × ${num(v, 'lw')} = ${k * num(v, 'lw')}` : '';
      break;
    }
    default:
      draw = <GeoDraw pts={pts} litCorners={k} />;
      caption = k ? `${k}` : '';
  }
  return (
    <button class="w-shape" onClick={act} disabled={done} dir="ltr" aria-label="לגעת בצורה">
      <div class="sb-draw">{draw}</div>
      <div class="sb-cap">{caption || ' '}</div>
    </button>
  );
}

widgets.register('shapeBoard', { label: 'לוח הצורות', component: ShapeBoard });
