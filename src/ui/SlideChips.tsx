import { useRef } from 'preact/hooks';
import { play } from '@/core/audio/sound';
import { Icon } from './icons';

/**
 * A sideways row of choices with ‹ › arrows, for lists that can grow (children, subjects).
 * It never wraps or scrolls the page, however many items there are.
 */
export function SlideChips<T extends string>({ options, value, onChange, label, render, extra }: {
  options: T[];
  value: T | null;
  onChange: (v: T) => void;
  label: string;
  render: (v: T) => string;
  /** One more button at the end (for example "+ new child"). */
  extra?: { label: string; onClick: () => void };
}) {
  const row = useRef<HTMLDivElement>(null);
  const slide = (dir: 1 | -1) => row.current?.scrollBy({ left: dir * 140, behavior: 'smooth' });
  return (
    <div class="slide-chips">
      <button class="slide-arrow" aria-label="הקודם" onClick={() => slide(1)}>
        <Icon name="back" size={20} />
      </button>
      <div ref={row} class="slide-row" role="group" aria-label={label}>
        {options.map((o) => (
          <button
            key={o}
            class="slide-chip"
            aria-pressed={o === value}
            onClick={() => {
              play('tap');
              onChange(o);
            }}
          >
            {render(o)}
          </button>
        ))}
        {extra && (
          <button class="slide-chip extra" onClick={extra.onClick}>
            <Icon name="plus" size={16} /> {extra.label}
          </button>
        )}
      </div>
      <button class="slide-arrow" aria-label="הבא" onClick={() => slide(-1)}>
        <Icon name="next" size={20} />
      </button>
    </div>
  );
}
