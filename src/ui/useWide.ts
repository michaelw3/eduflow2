import { useEffect, useState } from 'preact/hooks';

/** Same breakpoint as the CSS: tablets and wide screens in landscape. */
export const WIDE_QUERY = '(min-width: 760px) and (min-aspect-ratio: 1/1)';

export function useWide(): boolean {
  const mq = typeof matchMedia === 'undefined' ? null : matchMedia(WIDE_QUERY);
  const [wide, setWide] = useState(mq?.matches ?? false);
  useEffect(() => {
    if (!mq) return;
    const on = () => setWide(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return wide;
}
