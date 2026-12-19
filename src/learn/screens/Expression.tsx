import { MathText } from './MathText';

/**
 * Shows "8 + 5 = ☐" left to right, with the box filled by `value` when there is one.
 * Long expressions shrink so they always fit on one line.
 */
export function Expression({ expr, value }: { expr: string; value?: string }) {
  // A Hebrew note after the maths ("34 ÷ 8 = 4 (ש׳ ☐)") is drawn on its own, right to left.
  const note = /^(.*?)\s*\(([^()]*[\u0590-\u05FF][^()]*)\)\s*$/.exec(expr);
  if (note && !/^\s*[\d.,]+\s*[\u0590-\u05FF]/.test(expr)) {
    const [, math, inner] = note;
    const box = <span class={`expr-box${value ? ' filled pop' : ''}`}>{value ? <MathText text={value} /> : ''}</span>;
    const noteHasBox = inner.includes('☐');
    const [before, after = ''] = inner.split('☐');
    return (
      <div class="expr-wrap">
        <Expression expr={math} value={noteHasBox ? undefined : value} />
        <bdi dir="rtl" class="expr-note">({before}{noteHasBox && box}{after})</bdi>
      </div>
    );
  }
  // The box can sit inside a fraction ("2/3 = ☐/12"); MathText draws that one.
  const boxInFraction = /☐\/\d|\d\/☐/.test(expr);
  const parts = boxInFraction ? [expr] : expr.split('☐');
  // Units in Hebrew ("13 טון = ☐ ק״ג") read right to left and need a little more room.
  const hebrew = /[\u0590-\u05FF]/.test(expr);
  // Only amounts with units ("13 טון") flip the line; a Hebrew note after the maths ("(ש׳ ☐)") doesn't.
  const units = hebrew && /^\s*[\d.,]+\s*[\u0590-\u05FF]/.test(expr);
  const len = expr.replace(/\d+\/\d+/g, 'xx').length + (value?.length ?? 2) + (units ? 5 : 0);
  // A comparison keeps its sides left and right, so < and > point the way they look; each side
  // ("7 ליטר") is kept whole by isolating it.
  const compare = units && !expr.includes('=');
  const rtl = units && !compare;
  const size = len <= 12 ? 'xl' : len <= 17 ? 'lg' : len <= 21 ? 'md' : len <= 27 ? 'sm' : 'xs';
  return (
    <div class={`expr expr-${size}`} dir={rtl ? 'rtl' : 'ltr'} aria-label={expr.replace('☐', value ?? 'כמה')}>
      {parts.map((p, i) => (
        <span key={i}>
          {compare ? <bdi dir="rtl">{p.trim()}</bdi> : <MathText text={p} box={boxInFraction ? value : undefined} />}
          {i < parts.length - 1 && <span class={`expr-box${value ? ' filled pop' : ''}`} style={compare ? { margin: '0 .3em' } : undefined}>{value ? <MathText text={value} /> : ''}</span>}
        </span>
      ))}
    </div>
  );
}
