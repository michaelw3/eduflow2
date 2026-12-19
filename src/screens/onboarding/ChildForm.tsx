import { useState } from 'preact/hooks';
import type { Addressing } from '@/core/data/types';
import { Chips } from '@/ui/controls';
import { GRADE_LETTERS, suggestedGrade } from '@/i18n/text';
import type { ChildInput } from '@/app/state';

const AGES = [6, 7, 8, 9, 10, 11, 12, 13, 14];
const GRADES = [1, 2, 3, 4, 5, 6, 7, 8, 9];

/** Name, how to address the child, age and grade. Used in onboarding and in parent mode. */
export function ChildForm({ initial, submitLabel, onSubmit, onCancel }: { initial?: ChildInput; submitLabel: string; onSubmit: (c: ChildInput) => void | Promise<void>; onCancel?: () => void }) {
  const [name, setName] = useState(initial?.name ?? '');
  const [addressing, setAddressing] = useState<Addressing | null>(initial?.addressing ?? null);
  const [age, setAge] = useState<number | null>(initial?.age ?? null);
  const [grade, setGrade] = useState<number | null>(initial?.grade ?? null);
  const [gradeTouched, setGradeTouched] = useState(!!initial);
  const [busy, setBusy] = useState(false);

  const ok = name.trim().length > 0 && addressing && age && grade;

  return (
    <div class="stack" style={{ gap: '18px' }}>
      <div class="field">
        <label for="child-name">שם הילד או הילדה</label>
        <input id="child-name" class="input" value={name} maxLength={20} autoComplete="off" onInput={(e) => setName((e.target as HTMLInputElement).value)} />
      </div>
      <div class="field">
        <label>איך לפנות? (בעברית זה משנה את המילים)</label>
        <Chips<Addressing> label="פנייה" options={['m', 'f']} value={addressing} onChange={setAddressing} render={(v) => (v === 'm' ? 'בן: "מוכן?"' : 'בת: "מוכנה?"')} />
      </div>
      <div class="field">
        <label>גיל</label>
        <Chips
          label="גיל"
          options={AGES}
          value={age}
          onChange={(a) => {
            setAge(a);
            if (!gradeTouched) setGrade(suggestedGrade(a));
          }}
        />
      </div>
      <div class="field">
        <label>כיתה</label>
        <Chips
          label="כיתה"
          options={GRADES}
          value={grade}
          render={(g) => GRADE_LETTERS[g - 1]}
          onChange={(g) => {
            setGrade(g);
            setGradeTouched(true);
          }}
        />
        <p class="hint">האפליקציה מתחילה מהכיתה הזאת ומתאימה את עצמה מהר למעלה או למטה, בנפרד לכל נושא.</p>
      </div>
      <div class="stack">
        <button
          class="btn block"
          disabled={!ok || busy}
          onClick={async () => {
            if (!ok) return;
            setBusy(true);
            try {
              await onSubmit({ name: name.trim(), addressing: addressing!, age: age!, grade: grade! });
            } finally {
              setBusy(false);
            }
          }}
        >
          {submitLabel}
        </button>
        {onCancel && (
          <button class="btn secondary block" onClick={onCancel}>
            ביטול
          </button>
        )}
      </div>
    </div>
  );
}
