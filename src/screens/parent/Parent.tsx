import { parentUnlocked } from '@/app/state';
import { ParentTasks } from '@/tasks/screens/ParentTasks';
import { ParentGate } from './ParentGate';
import { ParentHome } from './ParentHome';
import { ParentStats } from './ParentStats';

/** Parent area pages: "/parent" (home), "/parent/tasks", "/parent/stats[/subject[/detail]]". */
export function Parent({ path }: { path: string[] }) {
  if (!parentUnlocked.value) return <ParentGate />;
  if (path[0] === 'tasks') return <ParentTasks />;
  if (path[0] === 'stats') return <ParentStats path={path.slice(1)} />;
  return <ParentHome />;
}
