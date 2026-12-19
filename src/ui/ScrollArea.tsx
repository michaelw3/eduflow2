import { useEffect, useRef, useState } from 'preact/hooks';
import type { ComponentChildren } from 'preact';

/** An adult screen that may scroll. A soft fade at the bottom shows there is more below. */
export function ScrollArea({ children }: { children: ComponentChildren }) {
  const ref = useRef<HTMLElement>(null);
  const [more, setMore] = useState(false);
  const check = () => {
    const el = ref.current;
    if (el) setMore(el.scrollHeight - el.scrollTop - el.clientHeight > 8);
  };
  useEffect(() => {
    check();
    const el = ref.current;
    const ro = el && typeof ResizeObserver !== 'undefined' ? new ResizeObserver(check) : null;
    if (el) ro?.observe(el.firstElementChild ?? el);
    return () => ro?.disconnect();
  }, []);
  return (
    <main ref={ref} class={`app-main scrolls ${more ? 'more' : ''}`} onScroll={check}>
      {children}
    </main>
  );
}
