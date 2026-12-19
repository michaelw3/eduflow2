import { generators } from './registry';
import { randInt, shuffle } from './random';
import { makeKitGenerator, pick } from './kit';
import type { Generator } from '../types';

/**
 * Data and probability: readBar, mostLeast, diffBar, totalBar (a bar chart), mean, mode, meanBar,
 * likelihood (בטוח / סביר / לא סביר / בלתי אפשרי), mostLikely, probFrac ("3/8"), probPercent.
 */
export interface DataParams {
  /** Bar values go up in this step (1, 2, 5, 10). */
  scales?: number[];
  /** Largest bar value in scale steps. */
  maxSteps?: number;
  /** mean / mode: how many numbers and how big. */
  count?: [number, number];
  maxValue?: number;
  /** probPercent: bag totals that make whole percents. */
  totals?: number[];
  learn?: string;
}

const THEMES: { about: string; items: string[] }[] = [
  { about: 'הפרי האהוב', items: ['תפוח', 'בננה', 'ענבים', 'תות', 'אבטיח'] },
  { about: 'חיית המחמד האהובה', items: ['כלב', 'חתול', 'דג', 'ארנב', 'תוכי'] },
  { about: 'הספורט האהוב', items: ['כדורגל', 'כדורסל', 'שחייה', 'ריצה', 'טניס'] },
  { about: 'הצבע האהוב', items: ['אדום', 'כחול', 'ירוק', 'צהוב', 'סגול'] },
  { about: 'המשחק האהוב', items: ['מחבואים', 'תופסת', 'קלפים', 'לגו', 'פאזל'] }
];
const BALLS = ['אדום', 'כחול', 'ירוק', 'צהוב'];
const LIKELY = ['בטוח', 'סביר', 'לא סביר', 'בלתי אפשרי'];

interface Chart { about: string; labels: string[]; values: number[]; scale: number }

function chart(p: DataParams, rand: () => number): Chart {
  const t = pick(rand, THEMES);
  const n = randInt(rand, 3, 5);
  const labels = shuffle([...t.items], rand).slice(0, n);
  const scale = pick(rand, p.scales ?? [1]);
  const values = labels.map(() => randInt(rand, 1, p.maxSteps ?? 10) * scale);
  return { about: t.about, labels, values, scale };
}
const chartVars = (c: Chart) => ({ labels: c.labels.join(','), values: c.values.join(','), scale: c.scale, about: c.about, show: 'bars' });
const chartFigure = (c: Chart) => ({ type: 'bars', labels: c.labels.join(','), values: c.values.join(','), scale: c.scale, about: c.about });
const chartId = (c: Chart) => `${c.labels.join(',')}=${c.values.join(',')}`;

function bag(rand: () => number, total: number) {
  const k = randInt(rand, 2, 3);
  const colors = shuffle([...BALLS], rand).slice(0, k);
  const counts = colors.map(() => 0);
  for (let i = 0; i < total; i++) counts[i < k ? i : randInt(rand, 0, k - 1)]++;
  return { colors, counts };
}
const bagVars = (b: { colors: string[]; counts: number[] }) => ({ colors: b.colors.join(','), counts: b.counts.join(','), total: b.counts.reduce((s, x) => s + x, 0), show: 'bag' });

const gen = makeKitGenerator<DataParams>({
  kinds: {
    readBar(p, rand) {
      const c = chart(p, rand);
      const i = randInt(rand, 0, c.labels.length - 1);
      return {
        id: `${chartId(c)}|${i}`, near: `b${chartId(c)}`, prompt: `כמה ילדים בחרו ב${c.labels[i]}?`, speech: `שאלנו ילדים מה ${c.about}. כמה ילדים בחרו ב${c.labels[i]}?`, answer: c.values[i],
        mistakes: { neighbour: c.values[(i + 1) % c.values.length], steps: c.scale > 1 ? c.values[i] / c.scale : undefined },
        vars: { ...chartVars(c), item: c.labels[i], v: c.values[i] }, figure: chartFigure(c)
      };
    },
    mostLeast(p, rand) {
      const c = chart(p, rand);
      const max = Math.max(...c.values), min = Math.min(...c.values);
      const most = rand() < 0.5;
      const target = most ? max : min;
      if (c.values.filter((v) => v === target).length > 1) return null;
      const ans = c.labels[c.values.indexOf(target)];
      return {
        id: `${chartId(c)}|${most ? 'max' : 'min'}`, near: `b${chartId(c)}`, prompt: most ? 'מה בחרו הכי הרבה ילדים?' : 'מה בחרו הכי מעט ילדים?', speech: most ? `מה ${c.about}, שהכי הרבה ילדים בחרו?` : 'מה בחרו הכי מעט ילדים?', answer: ans,
        mistakes: { opposite: c.labels[c.values.indexOf(most ? min : max)] }, distractors: c.labels, mode: 'choice',
        vars: { ...chartVars(c), item: ans, v: target, most: most ? 'הגבוה' : 'הנמוך' }, figure: chartFigure(c)
      };
    },
    diffBar(p, rand) {
      const c = chart(p, rand);
      const i = randInt(rand, 0, c.labels.length - 1), j = randInt(rand, 0, c.labels.length - 1);
      if (c.values[i] <= c.values[j]) return null;
      const d = c.values[i] - c.values[j];
      return {
        id: `${chartId(c)}|${i}-${j}`, near: `b${chartId(c)}`, prompt: `בכמה ילדים יותר בחרו ב${c.labels[i]} מאשר ב${c.labels[j]}?`, speech: `בכמה ילדים יותר בחרו ב${c.labels[i]} מאשר ב${c.labels[j]}?`, answer: d,
        mistakes: { added: c.values[i] + c.values[j], bigOne: c.values[i] }, vars: { ...chartVars(c), a: c.labels[i], b: c.labels[j], va: c.values[i], vb: c.values[j] }, figure: chartFigure(c)
      };
    },
    totalBar(p, rand) {
      const c = chart(p, rand);
      const sum = c.values.reduce((s, x) => s + x, 0);
      return {
        id: `${chartId(c)}|sum`, near: `b${chartId(c)}`, prompt: 'כמה ילדים נשאלו בסך הכול?', speech: 'כמה ילדים נשאלו בסך הכול? מחברים את כל העמודות.', answer: sum,
        mistakes: { categories: c.values.length, missedOne: sum - c.values[c.values.length - 1] }, vars: { ...chartVars(c), sum }, figure: chartFigure(c)
      };
    },
    meanBar(p, rand) {
      const c = chart(p, rand);
      const sum = c.values.reduce((s, x) => s + x, 0);
      if (sum % c.values.length) return null;
      const mean = sum / c.values.length;
      return {
        id: `${chartId(c)}|mean`, near: `b${chartId(c)}`, prompt: 'מה הממוצע של העמודות?', speech: 'מה הממוצע? מחברים הכול ומחלקים במספר העמודות.', answer: mean,
        mistakes: { sumOnly: sum, middle: [...c.values].sort((x, y) => x - y)[Math.floor(c.values.length / 2)] }, vars: { ...chartVars(c), sum, n: c.values.length, list: c.values.join(' + ') }, figure: chartFigure(c)
      };
    },
    mean(p, rand) {
      const [lo, hi] = p.count ?? [3, 5];
      const n = randInt(rand, lo, hi);
      const max = p.maxValue ?? 20;
      const vals = Array.from({ length: n - 1 }, () => randInt(rand, 1, max));
      // The last number makes the mean whole.
      const target = randInt(rand, 1, max);
      const last = target * n - vals.reduce((s, x) => s + x, 0);
      if (last < 1 || last > max) return null;
      vals.push(last);
      const sum = target * n;
      const list = vals.join(', ');
      return {
        id: list, near: `m${[...vals].sort((x, y) => x - y).join(',')}`, prompt: `מה הממוצע של: ${list}?`, speech: `מה הממוצע של המספרים ${list}?`, answer: target,
        mistakes: { sumOnly: sum, wrongCount: sum % (n - 1) === 0 ? sum / (n - 1) : undefined, middle: [...vals].sort((x, y) => x - y)[Math.floor(n / 2)] },
        vars: { list: vals.join(' + '), sum, n, labels: vals.map((_, i) => String(i + 1)).join(','), values: vals.join(','), scale: 1, about: '', show: 'mean' }
      };
    },
    mode(p, rand) {
      const max = p.maxValue ?? 10;
      const n = randInt(rand, 6, 9);
      const top = randInt(rand, 1, max);
      const vals = [top, top, top];
      while (vals.length < n) {
        const v = randInt(rand, 1, max);
        if (v !== top && vals.filter((x) => x === v).length < 2) vals.push(v);
      }
      const list = shuffle(vals, rand).join(', ');
      return {
        id: list, near: `o${[...vals].sort((x, y) => x - y).join(',')}`, prompt: `מה השכיח: ${list}?`, speech: `מה השכיח, המספר שמופיע הכי הרבה פעמים: ${list}?`, answer: top,
        mistakes: { biggest: Math.max(...vals) !== top ? Math.max(...vals) : undefined, count: top !== 3 ? 3 : undefined }, distractors: [...new Set(vals)].filter((v) => v !== top),
        mode: 'choice', vars: { list, top, times: 3, show: 'mode', values: vals.join(','), n }
      };
    },
    likelihood(_p, rand) {
      const want = pick(rand, LIKELY);
      const total = randInt(rand, 4, 10);
      const color = pick(rand, BALLS);
      const target = want === 'בטוח' ? total : want === 'בלתי אפשרי' ? 0 : want === 'סביר' ? randInt(rand, Math.floor(total / 2) + 1, total - 1) : randInt(rand, 1, Math.ceil(total / 2) - 1);
      if (target < 0 || target > total || (want === 'סביר' && target === total) || (want === 'לא סביר' && target < 1)) return null;
      const other = BALLS.find((c) => c !== color)!;
      const b = { colors: target === total ? [color] : target === 0 ? [other] : [color, other], counts: target === total ? [total] : target === 0 ? [total] : [target, total - target] };
      return {
        id: `${color}|${target}/${total}`, near: `l${target}/${total}`, prompt: `מוציאים כדור בלי להסתכל. האם יצא כדור ${color}?`, speech: `מוציאים כדור אחד מהשקית בלי להסתכל. האם יצא כדור ${color}?`, answer: want,
        distractors: LIKELY.filter((w) => w !== want), mode: 'choice', vars: { ...bagVars(b), color, k: target }, figure: { type: 'bag', ...bagVars(b) }
      };
    },
    mostLikely(_p, rand) {
      const b = bag(rand, randInt(rand, 5, 12));
      const max = Math.max(...b.counts);
      if (b.counts.filter((x) => x === max).length > 1) return null;
      const ans = b.colors[b.counts.indexOf(max)];
      return {
        id: `${b.colors.join(',')}=${b.counts.join(',')}`, near: `k${b.counts.join(',')}`, prompt: 'איזה צבע הכי סביר שיצא?', speech: 'מוציאים כדור אחד בלי להסתכל. איזה צבע הכי סביר שיצא?', answer: ans,
        distractors: [...b.colors, ...BALLS].filter((c) => c !== ans), mode: 'choice', vars: { ...bagVars(b), color: ans, k: max }, figure: { type: 'bag', ...bagVars(b) }
      };
    },
    probFrac(_p, rand) {
      const b = bag(rand, randInt(rand, 4, 12));
      const i = randInt(rand, 0, b.colors.length - 1);
      const total = b.counts.reduce((s, x) => s + x, 0);
      const k = b.counts[i];
      return {
        id: `${b.colors.join(',')}=${b.counts.join(',')}|${i}`, near: `k${b.counts.join(',')}`, prompt: `מה הסיכוי להוציא כדור ${b.colors[i]}?`, speech: `מה הסיכוי להוציא כדור ${b.colors[i]}?`, answer: `${k}/${total}`,
        mistakes: { overOthers: total - k > 0 ? `${k}/${total - k}` : undefined, flipped: `${total - k}/${total}`, upsideDown: `${total}/${k}` }, mode: 'choice',
        vars: { ...bagVars(b), color: b.colors[i], k }, figure: { type: 'bag', ...bagVars(b) }
      };
    },
    probPercent(p, rand) {
      const total = pick(rand, p.totals ?? [10, 20, 25, 50]);
      const b = bag(rand, total);
      const i = randInt(rand, 0, b.colors.length - 1);
      const k = b.counts[i];
      const pct = (k * 100) / total;
      return {
        id: `${b.colors.join(',')}=${b.counts.join(',')}|${i}`, near: `k${b.counts.join(',')}`, prompt: `בשקית ${total} כדורים, ${k} מהם ${pluralColor(b.colors[i])}. מה הסיכוי באחוזים להוציא ${b.colors[i]}?`, speech: `מה הסיכוי באחוזים להוציא כדור ${b.colors[i]}?`, answer: pct,
        mistakes: { countOnly: k !== pct ? k : undefined, rest: 100 - pct !== pct ? 100 - pct : undefined }, vars: { ...bagVars(b), color: b.colors[i], k, pct }
      };
    }
  },
  example(skill, ex): ReturnType<Generator['example']> {
    const p = skill.params as unknown as DataParams;
    switch (p.learn) {
      case 'mean': {
        const vals = [ex.a ?? 4, ex.b ?? 6, ex.c ?? 8];
        const sum = vals.reduce((s, x) => s + x, 0);
        return { vars: { list: vals.join(' + '), sum, n: 3, labels: '1,2,3', values: vals.join(','), scale: 1, about: '', show: 'mean', ans: sum / 3 }, prompt: `הממוצע של ${vals.join(', ')}`, expr: '', speech: 'ממוצע' };
      }
      case 'bag': {
        const counts = [ex.a ?? 3, ex.b ?? 1];
        const b = { colors: ['אדום', 'כחול'], counts };
        const total = counts[0] + counts[1];
        return { vars: { ...bagVars(b), color: 'אדום', k: counts[0], ans: `${counts[0]}/${total}` }, prompt: `${counts[0]} אדומים ו-${counts[1]} כחולים`, expr: '', speech: 'שקית כדורים' };
      }
      default: {
        const t = THEMES[ex.theme ?? 0];
        const values = [ex.a ?? 4, ex.b ?? 7, ex.c ?? 3];
        const labels = t.items.slice(0, 3);
        return { vars: { labels: labels.join(','), values: values.join(','), scale: 1, about: t.about, show: 'bars', item: labels[1], v: values[1], ans: values[1] }, prompt: `שאלנו ילדים מה ${t.about}`, expr: '', speech: t.about };
      }
    }
  }
});

const pluralColor = (c: string) => ({ אדום: 'אדומים', כחול: 'כחולים', ירוק: 'ירוקים', צהוב: 'צהובים' })[c] ?? c;

generators.register('data', gen);
