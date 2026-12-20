import { useState } from 'preact/hooks';
import { children, removeChild, updateChild } from '@/app/state';
import { Sheet } from '@/ui/controls';
import { ChildForm } from '../onboarding/ChildForm';
import type { Child } from '@/core/data/types';

export function EditChild({ child, onClose }: { child: Child; onClose: () => void }) {
  const [confirmRemove, setConfirmRemove] = useState(false);
  return (
    <Sheet title={`עריכת ${child.name}`} onClose={onClose}>
      <ChildForm
        initial={{ name: child.name, addressing: child.addressing, age: child.age, grade: child.grade }}
        submitLabel="שמירה"
        onSubmit={async (input) => {
          await updateChild(child.id, input);
          onClose();
        }}
      />
      {children.value.length > 1 &&
        (confirmRemove ? (
          <div class="stack">
            <p class="error">להסיר את {child.name}? כל ההתקדמות שלו או שלה תימחק מהמכשיר.</p>
            <button class="btn danger" onClick={async () => { await removeChild(child.id); onClose(); }}>
              כן, להסיר
            </button>
          </div>
        ) : (
          <button class="link-btn" style={{ color: 'var(--warn)' }} onClick={() => setConfirmRemove(true)}>
            הסרת הילד
          </button>
        ))}
    </Sheet>
  );
}
