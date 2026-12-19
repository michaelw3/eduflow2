/**
 * Draws math text: "3/4" as a stacked fraction and "1 3/4" as a mixed number.
 * Division is always written "÷", so "/" only ever means a fraction.
 */
export function MathText({ text, box }: { text: string; /** Value shown in a box that sits inside a fraction ("☐/12"). */ box?: string }) {
  const out: preact.JSX.Element[] = [];
  const re = /(?:(\d+)[ \u00a0])?(\d+|☐)\/(\d+|☐)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let i = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(<span key={i++}>{text.slice(last, m.index)}</span>);
    out.push(
      <span class="mixed" key={i++}>
        {m[1] && <span class="whole">{m[1]}</span>}
        <span class="frac" aria-label={`${m[1] ? m[1] + ' ו' : ''}${m[2]} חלקי ${m[3]}`}>
          <span class="num">{m[2] === '☐' ? <FracBox value={box} /> : m[2]}</span>
          <span class="den">{m[3] === '☐' ? <FracBox value={box} /> : m[3]}</span>
        </span>
      </span>
    );
    last = re.lastIndex;
  }
  if (last < text.length) out.push(<span key={i++}>{text.slice(last)}</span>);
  return <>{out}</>;
}

const FracBox = ({ value }: { value?: string }) => <span class={`expr-box small${value ? ' filled pop' : ''}`}>{value ?? ''}</span>;

/** Hebrew text in an answer (shape names, units) reads right to left and needs a smaller size. */
export const isWords = (s: string) => /[\u05D0-\u05EA]/.test(s);
