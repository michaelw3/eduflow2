import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';

/**
 * Shows its content at full size when it fits and scales it down when it doesn't,
 * so a picture never pushes a kid screen into scrolling.
 */
export function FitBox({ children, class: cls = '', min = 0.5 }: { children: ComponentChildren; class?: string; min?: number }) {
  const outer = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  const [h, setH] = useState<number | undefined>(undefined);
  useEffect(() => {
    const o = outer.current, i = inner.current;
    if (!o || !i) return;
    const measure = () => {
      const natural = i.scrollHeight, wide = i.scrollWidth;
      if (!natural || !wide) return;
      const s = Math.max(min, Math.min(1, o.clientHeight / natural, o.clientWidth / wide));
      setScale(s);
      setH(natural);
    };
    measure();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    ro?.observe(o);
    ro?.observe(i);
    return () => ro?.disconnect();
  }, []);
  return (
    <div ref={outer} class={`fitbox ${cls}`}>
      <div ref={inner} class="fitbox-in" style={{ transform: scale < 1 ? `scale(${scale})` : undefined, marginBottom: h !== undefined && scale < 1 ? `${-h * (1 - scale)}px` : undefined }}>
        {children}
      </div>
    </div>
  );
}
