import { num, useActions, widgets, type WidgetProps } from './registry';

/**
 * Tens rods and ones cubes. Addition adds b's rods, then its cubes; ten cubes bundle into a rod.
 * Subtraction takes b's rods away, breaks a rod into ten cubes if needed, then takes cubes away.
 */
function BaseTen(props: WidgetProps) {
  const v = props.vars;
  const add = v.op !== '-';
  const aT = num(v, 'aTensCount');
  const aO = num(v, 'aOnes');
  const bT = num(v, 'bTensCount');
  const bO = num(v, 'bOnes');
  const a = num(v, 'a');

  if (add) {
    const bundles = aO + bO >= 10;
    const total = bT + bO;
    const restAt = bundles ? bT + (10 - aO) : null;
    const { n, act, show } = useActions(total, restAt, props, (k) => a + Math.min(k, bT) * 10 + Math.max(0, k - bT));
    const addedRods = Math.min(n, bT);
    const addedCubes = Math.max(0, n - bT);
    const bundled = aO + addedCubes >= 10;
    const rods: string[] = [...Array(aT).fill('on'), ...Array(addedRods).fill('added'), ...(bundled ? ['bundle'] : [])];
    const cubesA = bundled ? 0 : aO;
    const cubesB = bundled ? aO + addedCubes - 10 : addedCubes;
    const cubes: string[] = [...Array(cubesA).fill('on'), ...Array(cubesB).fill('added')];
    return <Blocks rods={rods} cubes={cubes} act={act} show={show} label="להוסיף מוט או קובייה" />;
  }

  const borrow = aO < bO;
  const total = bT + (borrow ? 1 : 0) + bO;
  const { n, act, show } = useActions(total, borrow ? bT + 1 : null, props, (k) => {
    if (borrow && k === bT + 1) return null;
    const cubesGone = Math.max(0, k - bT - (borrow ? 1 : 0));
    return a - Math.min(k, bT) * 10 - cubesGone;
  });
  const gonRods = Math.min(n, bT);
  const broken = borrow && n > bT ? 1 : 0;
  const cubeCount = aO + broken * 10;
  const goneCubes = Math.max(0, n - bT - (borrow ? 1 : 0));
  const rods: string[] = Array.from({ length: aT - broken }, (_, i) => (i >= aT - broken - gonRods ? 'gone' : 'on'));
  const cubes: string[] = Array.from({ length: cubeCount }, (_, i) => (i >= cubeCount - goneCubes ? 'gone' : i >= aO ? 'broken' : 'on'));
  return <Blocks rods={rods} cubes={cubes} act={act} show={show} label="להוריד מוט או קובייה" />;
}

function Blocks({ rods, cubes, act, show, label }: { rods: string[]; cubes: string[]; act: () => void; show: boolean; label: string }) {
  return (
    <button class="w-baseten" onClick={act} disabled={show} aria-label={label} dir="ltr">
      <div class="rods">
        {rods.map((c, i) => (
          <span class={`rod ${c}`} key={i}>
            {Array.from({ length: 10 }, (_, j) => (
              <i key={j} />
            ))}
          </span>
        ))}
      </div>
      <div class="cubes" style={{ '--rows': Math.ceil(Math.max(cubes.length, 1) / 5) }}>
        {cubes.map((c, i) => (
          <span class={`cube ${c}`} key={i} />
        ))}
      </div>
    </button>
  );
}

widgets.register('baseTen', { label: 'עשרות ואחדות', component: BaseTen });
