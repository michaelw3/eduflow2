import { createPortal } from 'preact/compat';
import { learnRules } from '../engine/rules';
import { useEffect, useState } from 'preact/hooks';
import { activeChild, children, family, getRepo, updateChild, updateFamilySettings } from '@/app/state';
import { Chips, Toggle } from '@/ui/controls';
import { gradeName } from '@/i18n/text';
import { learnCatalog } from '../catalog';
import { engineView, refreshLearnState, setEngineView } from '../service';
import { focusDone } from '../engine/planner';
import type { Progress } from '../engine/progress';

const levelText = (lvl: number) => {
  const g = Math.floor(lvl);
  return g < 1 ? 'לפני כיתה א׳' : `${gradeName(g)} (${lvl.toFixed(1)})`;
};

/** Enough fast wrong answers in a topic to tell the parent the child may be guessing. */
const guessing = (st: { guesses?: number; answers: number }) => (st.guesses ?? 0) >= learnRules.guessing.parentMin && (st.guesses ?? 0) / Math.max(1, st.answers) >= learnRules.guessing.parentShare;

/** Parent area: lesson length, focus topics, levels per topic, and the engine view switch. */
export function LearnPanel() {
  const fam = family.value!;
  const kids = children.value;
  const [childId, setChildId] = useState(activeChild.value?.id ?? kids[0]?.id ?? '');
  const child = kids.find((k) => k.id === childId) ?? kids[0];
  const [progress, setProgress] = useState<Progress | null>(null);
  const [picking, setPicking] = useState(false);

  useEffect(() => {
    if (!child) return;
    void getRepo().getProgress(child.id).then((p) => setProgress(p ?? null));
  }, [child?.id]);

  if (!child) return null;
  const topics = learnCatalog.topics().filter((t) => learnCatalog.skills(t.id).length);
  const focus = child.focusTopics ?? [];
  const toggleFocus = async (id: string) => {
    const next = focus.includes(id) ? focus.filter((f) => f !== id) : [...focus, id];
    await updateChild(child.id, { focusTopics: next });
    if (child.id === activeChild.value?.id) await refreshLearnState();
  };

  const clearFocus = async () => {
    await updateChild(child.id, { focusTopics: [] });
    if (child.id === activeChild.value?.id) await refreshLearnState();
  };

  return (
    <section class="card stack">
      <h2 class="title" style={{ fontSize: '19px' }}>למידה</h2>
      <div class="field">
        <label>אורך משימה יומית</label>
        <Chips label="אורך משימה" options={[3, 6, 10] as const} value={fam.settings.sessionMinutes} render={(m) => `${m} דק׳`} onChange={(m) => void updateFamilySettings({ sessionMinutes: m })} />
      </div>

      {kids.length > 1 && (
        <div class="field">
          <label>ילד</label>
          <Chips label="ילד" options={kids.map((k) => k.id)} value={child.id} render={(id) => kids.find((k) => k.id === id)!.name} onChange={setChildId} />
        </div>
      )}

      <div class="field">
        <label>נושאים להתמקד בהם</label>
        <div class="row between focus-line">
          <span class="focus-summary">{focus.length ? focus.map((id) => learnCatalog.topic(id)?.name ?? id).join(', ') : 'אין מיקוד'}</span>
          <button class="btn small secondary" onClick={() => setPicking(true)}>
            שינוי
          </button>
        </div>
        <p class="hint">
          {focus.length
            ? 'המשימות יגיעו רק מהנושאים שבחרתם, ונושאים אחרים ייפתחו כשהילד ישלוט בהם עד רמת הכיתה.'
            : 'בלי בחירה, האפליקציה בוחרת בעצמה נושא שמתאים לרמה ולזמן שעבר מאז הפעם האחרונה.'}
        </p>
      </div>

      <div class="field">
        <label>רמה בכל נושא</label>
        {topics.map((t) => {
          const st = progress?.topics[t.id];
          return (
            <div key={t.id} class="row between list-row">
              <span>{t.name}</span>
              <span class="small muted">
                {!st || !st.placed ? 'עוד לא נבדק' : levelText(st.level)}
                {focus.includes(t.id) && progress && focusDone(progress, t.id, child.grade) ? ' · הושלם' : ''}
                {st && guessing(st) ? ` · נראה שיש ניחושים (${st.guesses})` : ''}
              </span>
            </div>
          );
        })}
        <p class="hint">הילד לא רואה את הרמות. הן כאן רק בשבילכם.</p>
      </div>

      <div class="row between">
        <span>תצוגת מנוע (מראה בשיעור למה נבחרה כל שאלה)</span>
        <Toggle label="תצוגת מנוע" checked={engineView.value} onChange={(v) => void setEngineView(v)} />
      </div>
      {picking && createPortal(<FocusSheet focus={focus} onToggle={(id) => void toggleFocus(id)} onClear={() => void clearFocus()} onClose={() => setPicking(false)} />, document.body)}
    </section>
  );
}

/** Focus topics: a checklist grouped by subject, in a sheet (stays compact however many subjects there are). */
function FocusSheet({ focus, onToggle, onClear, onClose }: { focus: string[]; onToggle: (id: string) => void; onClear: () => void; onClose: () => void }) {
  return (
    <div class="sheet-backdrop" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div class="sheet" role="dialog" aria-modal="true" aria-label="נושאים להתמקד בהם">
        <div class="row between">
          <h2 class="title">נושאים להתמקד בהם</h2>
          <button class="link-btn" onClick={onClose}>
            סיום
          </button>
        </div>
        {learnCatalog.subjects().map((sub) => {
          const list = learnCatalog.topics(sub.id).filter((t) => learnCatalog.skills(t.id).length);
          if (!list.length) return null;
          return (
            <div key={sub.id} class="focus-group">
              <h3>{sub.name}</h3>
              {list.map((t) => (
                <label key={t.id} class="focus-item">
                  <input type="checkbox" checked={focus.includes(t.id)} onChange={() => onToggle(t.id)} />
                  <span>{t.name}</span>
                </label>
              ))}
            </div>
          );
        })}
        <button class="btn block secondary" disabled={!focus.length} onClick={onClear}>
          בלי מיקוד (האפליקציה בוחרת)
        </button>
      </div>
    </div>
  );
}
