import { num, useActions, widgets, type WidgetProps } from './registry';

/**
 * Ten frames: the frame starts with `a` and each action moves one loose counter in.
 * Crossing ten fills the first frame, then the "rest" line plays and the second frame fills.
 */
function TenFrame(props: WidgetProps) {
  const a = num(props.vars, 'a');
  const b = num(props.vars, 'b');
  const ans = a + b;
  const toTen = (10 - (a % 10)) % 10;
  const crossing = a < 10 && ans > 10 && toTen > 0;
  const { n, act, show } = useActions(b, crossing ? toTen : null, props, (k) => a + k);
  const frames = ans > 10 ? 2 : 1;
  return (
    <button class="w-tenframe" onClick={act} disabled={show} aria-label="להזיז עיגול למסגרת">
      <div class="frames" dir="ltr">
        {Array.from({ length: frames }, (_, f) => (
          <div class="frame" key={f}>
            {Array.from({ length: 10 }, (_, c) => {
              const i = f * 10 + c;
              const cls = i < a ? 'dot on' : i < a + n ? 'dot added pop' : 'dot empty';
              return (
                <span class="cell" key={c}>
                  <span class={cls} />
                </span>
              );
            })}
          </div>
        ))}
      </div>
      <div class="loose" dir="ltr" aria-hidden="true">
        {Array.from({ length: b - n }, (_, i) => (
          <span class="dot added" key={i} />
        ))}
      </div>
    </button>
  );
}

widgets.register('tenFrame', { label: 'מסגרת עשר', component: TenFrame });
