import { figures, type FigureProps } from './registry';

/** A number with one digit marked (by its place value), for "what is this digit worth?". */
function NumberFigure({ figure }: FigureProps) {
  const n = Number(figure.n);
  const mark = Number(figure.mark);
  const s = String(n);
  const groups = s.length > 4;
  return (
    <div class="f-number" dir="ltr">
      {s.split('').map((c, i) => {
        const place = 10 ** (s.length - 1 - i);
        const comma = groups && i > 0 && (s.length - i) % 3 === 0;
        return (
          <span key={i}>
            {comma && <i class="f-comma">,</i>}
            <b class={place === mark ? 'mark' : ''}>{c}</b>
          </span>
        );
      })}
    </div>
  );
}

figures.register('number', NumberFigure);
