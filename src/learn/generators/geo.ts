import { generators } from './registry';
import { randInt } from './random';
import { fmt, makeKitGenerator, pick } from './kit';
import { SHAPES, fit, ptsToString, rectPoints, shapePoints, trianglePoints } from './geoShapes';
import type { Figure, Generator } from '../types';

/**
 * Geometry: nameShape, sides, corners, symmetry, angleType, perimeter (rectangle or polygon),
 * areaGrid (count squares), areaRect, missingAngle (triangle), areaTri, areaPar,
 * radius/diameter, circumference, areaCircle, volume.
 * Every question carries its shape as strings in vars so the hint picture draws the same thing.
 */
export interface GeoParams {
  /** Shapes nameShape / sides / symmetry may use. */
  shapes?: string[];
  /** Side lengths range (cm). */
  len?: [number, number];
  /** Angle types angleType may ask (חדה, ישרה, קהה, שטוחה). */
  angles?: string[];
  learn?: string;
}

const PI = 3.14;
const ANGLE_NAMES = ['חדה', 'ישרה', 'קהה', 'שטוחה'];
const SIDE_NAMES = ['משולש', 'ריבוע', 'מלבן', 'מעוין', 'מקבילית', 'טרפז', 'מחומש', 'משושה', 'מתומן', 'עיגול'];

const polyFigure = (pts: string, extra: Partial<Figure> = {}): Figure => ({ type: 'geo', pts, ...extra });

function angleOf(type: string, rand: () => number): number {
  switch (type) {
    case 'ישרה': return 90;
    case 'שטוחה': return 180;
    case 'חדה': return randInt(rand, 2, 16) * 5;
    default: return randInt(rand, 20, 34) * 5;
  }
}

const gen = makeKitGenerator<GeoParams>({
  kinds: {
    nameShape(p, rand) {
      const kind = pick(rand, p.shapes ?? ['triangle', 'square', 'rectangle', 'circle']);
      const info = SHAPES[kind];
      const turn = kind === 'circle' ? 0 : randInt(rand, 0, 7);
      const v = randInt(rand, 0, 3);
      const pts = kind === 'circle' ? '' : ptsToString(shapePoints(kind, turn, v));
      const others = (p.shapes ?? []).map((k) => SHAPES[k].name).filter((n) => n !== info.name);
      return {
        id: `${kind}|${turn}|${v}`, near: `n${kind}`, prompt: 'איך קוראים לצורה?', speech: 'איך קוראים לצורה הזאת?', answer: info.name,
        distractors: [...new Set([...others, ...SIDE_NAMES.filter((n) => n !== info.name)])].sort(() => rand() - 0.5),
        mode: 'choice', vars: { name: info.name, sides: info.sides, pts, show: kind === 'circle' ? 'circle' : 'corners', r: 0 },
        figure: kind === 'circle' ? { type: 'geo', circle: 32 + v * 2 } : polyFigure(pts)
      };
    },
    sides(p, rand) {
      const kind = pick(rand, (p.shapes ?? ['triangle', 'square', 'rectangle']).filter((k) => k !== 'circle'));
      const info = SHAPES[kind];
      const turn = randInt(rand, 0, 7), v = randInt(rand, 0, 3);
      const pts = ptsToString(shapePoints(kind, turn, v));
      const corners = rand() < 0.5;
      const text = corners ? 'כמה קודקודים, פינות, יש לצורה?' : 'כמה צלעות יש לצורה?';
      return {
        id: `${kind}|${turn}|${v}|${corners ? 'c' : 's'}`, near: `s${kind}`, prompt: text, speech: text, answer: info.sides,
        mistakes: { oneMore: info.sides + 1, oneLess: info.sides - 1 }, mode: 'choice',
        vars: { name: info.name, sides: info.sides, pts, what: corners ? 'קודקודים' : 'צלעות', show: corners ? 'corners' : 'sides' }, figure: polyFigure(pts)
      };
    },
    symmetry(p, rand) {
      const kind = pick(rand, (p.shapes ?? ['square', 'rectangle', 'isosceles', 'parallelogram']).filter((k) => k !== 'circle'));
      const info = SHAPES[kind];
      const turn = randInt(rand, 0, 7), v = randInt(rand, 0, 3);
      const pts = ptsToString(shapePoints(kind, turn, v));
      return {
        id: `${kind}|${turn}|${v}`, near: `y${kind}`, prompt: 'כמה צירי סימטריה יש לצורה?', speech: 'כמה צירי סימטריה יש לצורה? ציר סימטריה מחלק אותה לשני חצאים זהים.', answer: info.symmetry,
        mistakes: { sidesInstead: info.sides !== info.symmetry ? info.sides : undefined, oneMore: info.symmetry + 1, half: info.symmetry > 1 ? info.symmetry / 2 : undefined }, mode: 'choice',
        vars: { name: info.name, sides: info.sides, pts, show: 'sides' }, figure: polyFigure(pts)
      };
    },
    angleType(p, rand) {
      const type = pick(rand, p.angles ?? ['חדה', 'ישרה', 'קהה']);
      const deg = angleOf(type, rand);
      const turn = randInt(rand, 0, 11) * 30;
      return {
        id: `${deg}|${turn}`, near: `a${deg}`, prompt: 'איזו זווית זו?', speech: 'איזו זווית זו: חדה, ישרה, קהה או שטוחה?', answer: type,
        distractors: ANGLE_NAMES.filter((n) => n !== type && (p.angles ?? ANGLE_NAMES).includes(n)).concat(ANGLE_NAMES.filter((n) => n !== type)),
        mode: 'choice', vars: { deg, turn, type, show: 'angle' }, figure: { type: 'geo', angle: deg, turn }
      };
    },
    perimeter(p, rand) {
      const [lo, hi] = p.len ?? [2, 12];
      if (rand() < 0.6) {
        const w = randInt(rand, lo + 1, hi), h = randInt(rand, lo, Math.max(lo, w - 1));
        const pts = ptsToString(rectPoints(w, h));
        return {
          id: `r${w}x${h}`, near: `p${w},${h}`, prompt: 'מה ההיקף של המלבן, בס״מ?', speech: `מלבן באורך ${w} וברוחב ${h} סנטימטרים. מה ההיקף?`, answer: 2 * (w + h),
          mistakes: { halfWay: w + h, area: w * h !== 2 * (w + h) ? w * h : undefined, twoSides: 2 * w + h }, vars: { w, h, lens: [w, h, w, h].join(','), pts, show: 'perimeter', sum: 2 * (w + h) },
          figure: polyFigure(pts, { labels: [w, h, w, h].map((x) => `${x} ס״מ`).join('|'), rightAngles: 1 })
        };
      }
      const n = pick(rand, [3, 5, 6]);
      const kind = n === 3 ? 'triangle' : n === 5 ? 'pentagon' : 'hexagon';
      const lens = Array.from({ length: n }, () => randInt(rand, lo, hi));
      const pts = ptsToString(shapePoints(kind, 0, 0));
      const sum = lens.reduce((s, x) => s + x, 0);
      return {
        id: `p${lens.join(',')}`, near: `p${lens.join(',')}`, prompt: 'מה ההיקף של הצורה, בס״מ?', speech: 'מה ההיקף של הצורה? מחברים את כל הצלעות.', answer: sum,
        mistakes: { missedSide: sum - lens[n - 1], extraSide: sum + lens[0] }, vars: { lens: lens.join(','), pts, show: 'perimeter', sum, w: lens[0], h: lens[1] },
        figure: polyFigure(pts, { labels: lens.map((x) => `${x}`).join('|') })
      };
    },
    areaGrid(_p, rand) {
      const w = randInt(rand, 2, 8), h = randInt(rand, 2, 5);
      // Sometimes an L shape: a rectangle with a corner cut off.
      const cut = rand() < 0.4 && w > 2 && h > 2 ? [randInt(rand, 1, w - 1), randInt(rand, 1, h - 1)] : [0, 0];
      const area = w * h - cut[0] * cut[1];
      return {
        id: `${w}x${h}|${cut.join(',')}`, near: `g${w},${h}`, prompt: 'מה השטח? כל משבצת היא סמ״ר אחד.', speech: 'כמה משבצות בתוך הצורה? כל משבצת היא סנטימטר רבוע אחד.', answer: area,
        mistakes: { perimeter: 2 * (w + h) !== area ? 2 * (w + h) : undefined, wPlusH: w + h }, vars: { w, h, cw: cut[0], ch: cut[1], area, show: 'area' },
        figure: { type: 'geo', grid: `${w},${h},${cut[0]},${cut[1]}` }
      };
    },
    areaRect(p, rand) {
      const [lo, hi] = p.len ?? [2, 12];
      const w = randInt(rand, lo + 1, hi), h = randInt(rand, lo, Math.max(lo, w - 1));
      const pts = ptsToString(rectPoints(w, h));
      return {
        id: `${w}x${h}`, near: `p${w},${h}`, prompt: 'מה השטח של המלבן, בסמ״ר?', speech: `מלבן באורך ${w} וברוחב ${h}. מה השטח?`, answer: w * h,
        mistakes: { perimeter: 2 * (w + h) !== w * h ? 2 * (w + h) : undefined, wPlusH: w + h }, vars: { w, h, area: w * h, cw: 0, ch: 0, pts, show: 'area' },
        figure: polyFigure(pts, { labels: `${w} ס״מ|${h} ס״מ||`, rightAngles: 1 })
      };
    },
    missingAngle(_p, rand) {
      const a = randInt(rand, 5, 16) * 5, b = randInt(rand, 5, 16) * 5;
      if (a + b >= 170) return null;
      const c = 180 - a - b;
      const pts = ptsToString(trianglePoints(a, b));
      return {
        id: `${a},${b}`, near: `t${Math.min(a, b)},${Math.max(a, b)}`, prompt: 'כמה מעלות בזווית החסרה?', speech: `במשולש יש זווית של ${a} מעלות וזווית של ${b} מעלות. כמה מעלות בזווית השלישית?`, answer: c,
        mistakes: { from360: 360 - a - b, from90: 90 - a - b > 0 ? 90 - a - b : undefined, sum: a + b }, vars: { a, b, c, pts, show: 'triangle' },
        figure: polyFigure(pts, { angles: `${a}°|${b}°|?` })
      };
    },
    areaTri(p, rand) {
      const [lo, hi] = p.len ?? [2, 12];
      const b = randInt(rand, lo, hi), h = randInt(rand, lo, hi);
      if ((b * h) % 2) return null;
      const off = randInt(rand, 0, b);
      const pts = ptsToString(fit([[0, h], [b, h], [off, 0]]));
      return {
        id: `${b}x${h}|${off}`, near: `a${b},${h}`, prompt: 'מה השטח של המשולש, בסמ״ר?', speech: `משולש עם בסיס ${b} וגובה ${h}. מה השטח?`, answer: (b * h) / 2,
        mistakes: { noHalf: b * h, sides: b + h }, vars: { b, h, bh: b * h, pts, show: 'triHeight' },
        figure: polyFigure(pts, { labels: `${b} ס״מ||`, height: `${off},${h}`, heightLabel: `${h} ס״מ` })
      };
    },
    areaPar(p, rand) {
      const [lo, hi] = p.len ?? [2, 12];
      const b = randInt(rand, lo + 1, hi), h = randInt(rand, lo, hi);
      const s = randInt(rand, 1, Math.max(1, Math.floor(b / 2)));
      const pts = ptsToString(fit([[0, h], [b, h], [b + s, 0], [s, 0]]));
      return {
        id: `${b}x${h}|${s}`, near: `a${b},${h}`, prompt: 'מה השטח של המקבילית, בסמ״ר?', speech: `מקבילית עם בסיס ${b} וגובה ${h}. מה השטח?`, answer: b * h,
        mistakes: { halved: (b * h) % 2 ? undefined : (b * h) / 2, sides: 2 * (b + h) }, vars: { b, h, bh: b * h, pts, show: 'parHeight' },
        figure: polyFigure(pts, { labels: `${b} ס״מ|||`, height: `${s},${h}`, heightLabel: `${h} ס״מ` })
      };
    },
    radius(p, rand) {
      const [lo, hi] = p.len ?? [2, 12];
      const r = randInt(rand, lo, hi * 2);
      const askD = rand() < 0.5;
      return {
        id: `${r}|${askD ? 'd' : 'r'}`, near: `c${r}`, prompt: askD ? `הרדיוס הוא ${r} ס״מ. מה הקוטר?` : `הקוטר הוא ${2 * r} ס״מ. מה הרדיוס?`, speech: askD ? `הרדיוס הוא ${r}. מה הקוטר?` : `הקוטר הוא ${2 * r}. מה הרדיוס?`, answer: askD ? 2 * r : r,
        mistakes: askD ? { same: r, squared: r * r !== 2 * r ? r * r : undefined } : { same: 2 * r, double: 4 * r }, vars: { r, d: 2 * r, show: 'circle', label: askD ? `${r}` : `${2 * r}` },
        figure: { type: 'geo', circle: 34, radius: askD ? `${r} ס״מ` : '', diameter: askD ? '' : `${2 * r} ס״מ` }
      };
    },
    circumference(p, rand) {
      const [lo, hi] = p.len ?? [1, 10];
      // Long decimal multiplications stay small enough to do by hand.
      const r = randInt(rand, lo, Math.min(hi, 25));
      const byD = rand() < 0.5;
      const ans = fmt(2 * PI * r);
      const given = byD ? `קוטר המעגל ${2 * r} ס״מ` : `רדיוס המעגל ${r} ס״מ`;
      return {
        id: `${r}|${byD ? 'd' : 'r'}`, near: `c${r}`, prompt: `${given}. מה ההיקף? (π = 3.14)`, speech: `${given.replace('ס״מ', 'סנטימטרים')}. מה ההיקף? פאי שווה 3.14`, answer: ans,
        mistakes: { noTwo: fmt(PI * r), area: fmt(PI * r * r) }, vars: { r, d: 2 * r, show: 'circle', label: `${r}` },
        figure: { type: 'geo', circle: 34, radius: byD ? '' : `${r} ס״מ`, diameter: byD ? `${2 * r} ס״מ` : '' }
      };
    },
    areaCircle(p, rand) {
      const [lo, hi] = p.len ?? [1, 10];
      const r = randInt(rand, lo, Math.min(hi, 12));
      const byD = rand() < 0.4;
      const ans = fmt(PI * r * r);
      const given = byD ? `קוטר העיגול ${2 * r} ס״מ` : `רדיוס העיגול ${r} ס״מ`;
      return {
        id: `${r}|${byD ? 'd' : 'r'}`, near: `c${r}`, prompt: `${given}. מה השטח? (π = 3.14)`, speech: `${given.replace('ס״מ', 'סנטימטרים')}. מה השטח? פאי שווה 3.14`, answer: ans,
        mistakes: { circumference: fmt(2 * PI * r), noSquare: r !== 1 && r !== 2 ? fmt(PI * r) : undefined, diameterSquared: fmt(PI * 4 * r * r) }, vars: { r, rr: r * r, d: 2 * r, show: 'circle', label: `${r}` },
        figure: { type: 'geo', circle: 34, radius: byD ? '' : `${r} ס״מ`, diameter: byD ? `${2 * r} ס״מ` : '' }
      };
    },
    volume(p, rand) {
      const [lo, hi] = p.len ?? [2, 9];
      const l = randInt(rand, lo, hi), w = randInt(rand, lo, hi), h = randInt(rand, lo, hi);
      return {
        id: `${l}x${w}x${h}`, near: `v${[l, w, h].sort().join(',')}`, prompt: 'מה הנפח של התיבה, בסמ״ק?', speech: `תיבה באורך ${l}, ברוחב ${w} ובגובה ${h}. מה הנפח?`, answer: l * w * h,
        mistakes: { addedAll: l + w + h, base: l * w, surface: 2 * (l * w + l * h + w * h) }, vars: { l, w, h, lw: l * w, show: 'volume' },
        figure: { type: 'geo', box: `${l},${w},${h}` }
      };
    }
  },
  example(skill, ex): ReturnType<Generator['example']> {
    const p = skill.params as unknown as GeoParams;
    switch (p.learn) {
      case 'angle': {
        const deg = ex.deg ?? 90;
        const type = deg < 90 ? 'חדה' : deg === 90 ? 'ישרה' : deg < 180 ? 'קהה' : 'שטוחה';
        return { vars: { deg, turn: 0, type, show: 'angle', ans: type }, prompt: `זווית של ${deg} מעלות`, expr: '', speech: `זווית של ${deg} מעלות` };
      }
      case 'perimeter': {
        const w = ex.w ?? 5, h = ex.h ?? 3;
        return { vars: { w, h, lens: [w, h, w, h].join(','), pts: ptsToString(rectPoints(w, h)), show: 'perimeter', sum: 2 * (w + h), ans: 2 * (w + h) }, prompt: `מלבן ${w} על ${h}: מה ההיקף?`, expr: '', speech: 'היקף' };
      }
      case 'area': {
        const w = ex.w ?? 4, h = ex.h ?? 3;
        return { vars: { w, h, cw: 0, ch: 0, area: w * h, show: 'area', ans: w * h }, prompt: `מלבן ${w} על ${h}: מה השטח?`, expr: `${w} × ${h} = ☐`, speech: 'שטח' };
      }
      case 'triangle': {
        const a = ex.a ?? 60, b = ex.b ?? 70;
        return { vars: { a, b, c: 180 - a - b, pts: ptsToString(trianglePoints(a, b)), show: 'triangle', ans: 180 - a - b }, expr: `${a} + ${b} + ☐ = 180`, speech: 'סכום הזוויות במשולש' };
      }
      case 'triHeight': {
        const b = ex.b ?? 6, h = ex.h ?? 4;
        return { vars: { b, h, bh: b * h, pts: ptsToString(fit([[0, h], [b, h], [b / 2, 0]])), show: 'triHeight', ans: (b * h) / 2 }, expr: `${b} × ${h} ÷ 2 = ☐`, speech: 'שטח משולש' };
      }
      case 'circle': {
        const r = ex.r ?? 3;
        return { vars: { r, d: 2 * r, rr: r * r, show: 'circle', label: `${r}`, ans: 2 * r }, prompt: `רדיוס ${r} ס״מ: מה הקוטר?`, expr: '', speech: 'מעגל' };
      }
      case 'volume': {
        const l = ex.l ?? 3, w = ex.w ?? 2, h = ex.h ?? 2;
        return { vars: { l, w, h, lw: l * w, show: 'volume', ans: l * w * h }, expr: `${l} × ${w} × ${h} = ☐`, speech: 'נפח' };
      }
      default: {
        const kind = ['triangle', 'square', 'pentagon', 'hexagon', 'rectangle'][ex.shape ?? 0];
        const info = SHAPES[kind];
        return { vars: { name: info.name, sides: info.sides, pts: ptsToString(shapePoints(kind, 0, 1)), show: 'corners', what: 'קודקודים', ans: info.sides }, prompt: `${info.name}: כמה קודקודים?`, expr: '', speech: info.name };
      }
    }
  }
});

generators.register('geo', gen);
