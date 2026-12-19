import { signal } from '@preact/signals';

/** Hash routing ("#/home"), which works on GitHub Pages and inside the Android app alike. */
export const route = signal(readHash());

function readHash(): string {
  if (typeof location === 'undefined') return '/';
  const h = location.hash.replace(/^#/, '');
  return h.startsWith('/') ? h : '/';
}

if (typeof window !== 'undefined') {
  window.addEventListener('hashchange', () => {
    route.value = readHash();
  });
}

export function go(path: string, opts: { replace?: boolean } = {}): void {
  const target = `#${path}`;
  if (opts.replace) history.replaceState(null, '', target);
  else if (location.hash !== target) history.pushState(null, '', target);
  route.value = path;
}

/** "/parent/child/abc" -> ["parent", "child", "abc"] */
export const segments = (path: string) => path.split('/').filter(Boolean);
