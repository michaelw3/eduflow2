import { children } from '@/app/state';
import { currentChildId, parentChildId, refreshTasks } from '@/tasks/service';
import { SlideChips } from '@/ui/SlideChips';

/**
 * The row at the top of every parent screen: whose settings, tasks and statistics you are looking at.
 * It only changes what the parent sees. It never changes who is using the phone.
 */
export function ChildSwitcher({ onAdd }: { onAdd?: () => void }) {
  const kids = children.value;
  if (!kids.length) return null;
  return (
    <SlideChips
      label="ילד"
      options={kids.map((k) => k.id)}
      value={currentChildId.value}
      render={(id) => kids.find((k) => k.id === id)?.name ?? ''}
      onChange={(id) => {
        parentChildId.value = id;
        void refreshTasks(id);
      }}
      extra={onAdd ? { label: 'ילד חדש', onClick: onAdd } : undefined}
    />
  );
}

/** The child the parent is looking at. */
export const viewedChild = () => children.value.find((k) => k.id === currentChildId.value) ?? children.value[0] ?? null;
