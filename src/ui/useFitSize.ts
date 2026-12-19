import { useEffect, useRef, useState } from 'preact/hooks';

/**
 * Measures a box and returns a size that fits inside it (for the companion, which scales
 * with the space it gets, so kid screens never need to scroll).
 */
export function useFitSize<T extends HTMLElement>(opts: { heightShare: number; widthShare: number; min: number; max: number; reserve?: number }) {
  const ref = useRef<T>(null);
  const [size, setSize] = useState(opts.min);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => {
      const h = el.clientHeight - (opts.reserve ?? 0);
      const w = el.clientWidth;
      const s = Math.round(Math.min(h * opts.heightShare, w * opts.widthShare));
      setSize(Math.max(opts.min, Math.min(opts.max, s)));
    };
    measure();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    ro?.observe(el);
    return () => ro?.disconnect();
  }, []);
  return { ref, size };
}
