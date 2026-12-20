/** The tasks feature: pack kind, checking rules, the child's task list and the parent's task pages. */
import './catalog';
import './service';
import { childPanels, sections } from '@/app/sections';
import { KidTasks } from './screens/KidTasks';
import { ChildTasks } from './screens/ParentTasks';

sections.register('tasks', { id: 'tasks', label: 'משימות', icon: 'tasks', order: 25, component: KidTasks });
childPanels.register('tasks', { label: 'משימות', order: 20, component: ChildTasks });
