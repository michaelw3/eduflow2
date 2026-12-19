import { useEffect, useRef, useState } from 'preact/hooks';
import type { Creature } from '@/world/types';
import { Companion } from '@/companion/Companion';
import { Icon } from './icons';
import { play } from '@/core/audio/sound';

/**
 * One scrolling row of creatures with ‹ › arrows and a position indicator.
 * Built to stay usable with 20+ creatures (Mike's rule).
 */
export function CreaturePicker({ creatures, selected, onSelect }: { creatures: Creature[]; selected: string; onSelect: (id: string) => void }) {
  const row = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ start: true, end: false });
  const [touching, setTouching] = useState(false);
  const [page, setPage] = useState({ index: 0, count: 1 });

  const update = () => {
    const el = row.current;
    if (!el) return;
    // RTL: scrollLeft runs from 0 (start, right edge) to negative values.
    const max = el.scrollWidth - el.clientWidth;
    const pos = Math.abs(el.scrollLeft);
    setEdges({ start: pos <= 2, end: pos >= max - 2 });
    const count = Math.max(1, Math.ceil(el.scrollWidth / el.clientWidth));
    setPage({ index: max <= 0 ? 0 : Math.round((pos / max) * (count - 1)), count });
  };

  useEffect(() => {
    update();
    const el = row.current;
    if (!el) return;
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(update) : null;
    ro?.observe(el);
    return () => ro?.disconnect();
  }, [creatures.length]);

  useEffect(() => {
    const el = row.current?.querySelector<HTMLElement>(`[data-id="${selected}"]`);
    el?.scrollIntoView?.({ block: 'nearest', inline: 'center', behavior: 'smooth' });
  }, [selected]);

  const scrollBy = (dir: 1 | -1) => {
    const el = row.current;
    if (!el) return;
    play('tap');
    // In RTL, moving "forward" (to the left) means a negative scroll.
    el.scrollBy({ left: -dir * el.clientWidth * 0.8, behavior: 'smooth' });
  };

  return (
    <div class="stack" style={{ gap: '4px' }}>
      <div class="picker">
        <button class="picker-arrow" aria-label="הקודם" disabled={edges.start} onClick={() => scrollBy(-1)}>
          <Icon name="back" />
        </button>
        <div
          ref={row}
          class={`picker-row ${touching ? 'touching' : ''}`}
          onScroll={update}
          onTouchStart={() => setTouching(true)}
          onTouchEnd={() => setTimeout(() => setTouching(false), 600)}
          role="listbox"
          aria-label="בחירת חבר"
        >
          {creatures.map((c) => (
            <button
              key={c.id}
              data-id={c.id}
              class="picker-item"
              role="option"
              aria-selected={c.id === selected}
              aria-pressed={c.id === selected}
              onClick={() => {
                play('pop');
                onSelect(c.id);
              }}
            >
              <Companion creature={c} mood="idle" size={72} still />
              {c.name}
            </button>
          ))}
        </div>
        <button class="picker-arrow" aria-label="הבא" disabled={edges.end} onClick={() => scrollBy(1)}>
          <Icon name="next" />
        </button>
      </div>
      <div class="picker-dots" aria-hidden="true" style={{ visibility: touching || page.count > 1 ? 'visible' : 'hidden' }}>
        {Array.from({ length: page.count }, (_, i) => (
          <span key={i} class={i === page.index ? 'on' : ''} />
        ))}
      </div>
    </div>
  );
}
