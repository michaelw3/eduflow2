/**
 * Shows "8 + 5 = ☐" left to right, with the box filled by `value` when there is one.
 * Long expressions shrink so they always fit on one line.
 */
export function Expression({ expr, value }: { expr: string; value?: string }) {
  const parts = expr.split('☐');
  const len = expr.length + (value?.length ?? 2);
  const size = len <= 12 ? 'xl' : len <= 17 ? 'lg' : 'md';
  return (
    <div class={`expr expr-${size}`} dir="ltr" aria-label={expr.replace('☐', value ?? 'כמה')}>
      {parts.map((p, i) => (
        <span key={i}>
          {p}
          {i < parts.length - 1 && <span class={`expr-box${value ? ' filled pop' : ''}`}>{value ?? ''}</span>}
        </span>
      ))}
    </div>
  );
}
