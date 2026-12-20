import { parentUnlocked } from '@/app/state';
import { ParentChild } from './ParentChild';
import { ParentGate } from './ParentGate';
import { ParentHome } from './ParentHome';

/** Parent area pages: "/parent" (the family) and "/parent/child/<id>[/<section>]" (one child). */
export function Parent({ path }: { path: string[] }) {
  if (!parentUnlocked.value) return <ParentGate />;
  if (path[0] === 'child' && path[1]) return <ParentChild id={path[1]} section={path[2]} />;
  return <ParentHome />;
}
