/**
 * A tiny, safe calculator for formulas written in content packs: numbers, names,
 * + - * / ( ), comparisons (< <= > >= ==) and the functions ceil, floor, min, max.
 * Example: evalFormula('ceil(a / b)', { a: 25, b: 4 }) === 7.
 */
type Tok = { t: 'num'; v: number } | { t: 'id'; v: string } | { t: 'op'; v: string };

function lex(src: string): Tok[] {
  const out: Tok[] = [];
  const re = /\s*(?:(\d+(?:\.\d+)?)|([A-Za-z_]\w*)|(<=|>=|==|[-+*/(),<>]))/y;
  let i = 0;
  while (i < src.length) {
    if (/\s/.test(src[i])) { i++; continue; }
    re.lastIndex = i;
    const m = re.exec(src);
    if (!m) throw new Error(`formula: unexpected "${src.slice(i)}" in "${src}"`);
    if (m[1]) out.push({ t: 'num', v: Number(m[1]) });
    else if (m[2]) out.push({ t: 'id', v: m[2] });
    else out.push({ t: 'op', v: m[3] });
    i = re.lastIndex;
  }
  return out;
}

const FUNCS: Record<string, (...a: number[]) => number> = { ceil: Math.ceil, floor: Math.floor, min: Math.min, max: Math.max };

export function evalFormula(src: string, vars: Record<string, number>): number {
  const toks = lex(src);
  let p = 0;
  const peek = () => toks[p];
  const take = (v?: string) => {
    const t = toks[p++];
    if (!t || (v && t.v !== v)) throw new Error(`formula: expected "${v ?? 'value'}" in "${src}"`);
    return t;
  };
  function cmp(): number {
    const l = sum();
    const t = peek();
    if (t?.t === 'op' && ['<', '<=', '>', '>=', '=='].includes(t.v)) {
      p++;
      const r = sum();
      return { '<': l < r, '<=': l <= r, '>': l > r, '>=': l >= r, '==': Math.abs(l - r) < 1e-9 }[t.v as '<'] ? 1 : 0;
    }
    return l;
  }
  function sum(): number {
    let v = prod();
    while (peek()?.t === 'op' && (peek().v === '+' || peek().v === '-')) v = take().v === '+' ? v + prod() : v - prod();
    return v;
  }
  function prod(): number {
    let v = unary();
    while (peek()?.t === 'op' && (peek().v === '*' || peek().v === '/')) v = take().v === '*' ? v * unary() : v / unary();
    return v;
  }
  function unary(): number {
    if (peek()?.t === 'op' && peek().v === '-') { p++; return -unary(); }
    return atom();
  }
  function atom(): number {
    const t = take();
    if (t.t === 'num') return t.v;
    if (t.t === 'op' && t.v === '(') { const v = cmp(); take(')'); return v; }
    if (t.t === 'id') {
      if (peek()?.t === 'op' && peek().v === '(') {
        const fn = FUNCS[t.v];
        if (!fn) throw new Error(`formula: unknown function ${t.v}`);
        take('(');
        const args = [cmp()];
        while (peek()?.v === ',') { p++; args.push(cmp()); }
        take(')');
        return fn(...args);
      }
      if (!(t.v in vars)) throw new Error(`formula: unknown name "${t.v}" in "${src}"`);
      return vars[t.v];
    }
    throw new Error(`formula: unexpected "${t.v}" in "${src}"`);
  }
  const v = cmp();
  if (p < toks.length) throw new Error(`formula: extra "${toks[p].v}" in "${src}"`);
  return Math.round(v * 1e9) / 1e9;
}

/** "s1 - c" with values -> "17 − 5" (the signs the app shows). */
export function showFormula(src: string, vars: Record<string, number>): string {
  return src
    .replace(/floor\(([^()]*)\)/g, '$1 (בלי שארית)')
    .replace(/ceil\(([^()]*)\)/g, '$1 (מעגלים למעלה)')
    .replace(/[A-Za-z_]\w*/g, (k) => (k in vars ? String(vars[k]) : k))
    .replace(/\s*-\s*/g, ' − ')
    .replace(/\s*\*\s*/g, ' × ')
    .replace(/\s*\/\s*/g, ' ÷ ')
    .replace(/\s*\+\s*/g, ' + ')
    .replace(/\s+/g, ' ')
    .trim();
}
