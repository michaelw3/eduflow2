import { parentUnlocked } from '@/app/state';
import { ParentGate } from './ParentGate';
import { ParentHome } from './ParentHome';

export function Parent() {
  return parentUnlocked.value ? <ParentHome /> : <ParentGate />;
}
