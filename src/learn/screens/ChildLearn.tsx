import { useEffect, useState } from 'preact/hooks';
import { createPortal } from 'preact/compat';
import { family, getRepo, updateChild, activeChild } from '@/app/state';
import { now } from '@/core/clock';
import { gradeName } from '@/i18n/text';
import type { AppEvent, Child } from '@/core/data/types';
import { Chips, Toggle } from '@/ui/controls';
import { SlideChips } from '@/ui/SlideChips';
import { learnCatalog } from '../catalog';
import type { Progress } from '../engine/progress';
import { engineView, refreshLearnState, setEngineView } from '../service';
import { subjectStats, type SubjectStat, type TopicStat } from '../stats';

const levelText = (lvl: number | null) => (lvl === null ? 'עוד לא התחיל' : lvl < 1 ? 'לפני כיתה א׳' : `${gradeName(Math.floor(lvl))} (${lvl.toFixed(1)})`);
const pct = (v: number | null) => (v === null ? '' : `${Math.round(v * 100)}%`);
const tone = (lvl: number | null, grade: number) => (lvl === null ? '' : lvl >= grade - 0.3 ? 'ok' : lvl >= grade - 1.5 ? 'warn' : 'bad');

/**
 * One child's learning page in the parent area: the picture first (subject, level, trend, what goes well
 * and what needs help, every topic), then the learning settings (mission length, focus).
 */
export function ChildLearn({ child }: { child: Child }) {
  const [data, setData] = useState<{ progress?: Progress; events: AppEvent[] } | null>(null);
  const subjects = learnCatalog.subjects().filter((s) => learnCatalog.topics(s.id).some((t) => learnCatalog.skills(t.id).length));
  const [subjectId, setSubjectId] = useState<string | null>(null);
  const current = subjects.find((s) => s.id === subjectId)?.id ?? subjects[0]?.id;

  useEffect(() => {
    setData(null);
    const repo = getRepo();
    void Promise.all([repo.getProgress(child.id), repo.events({ childId: child.id, type: 'learn.answer' })]).then(([progress, events]) => setData({ progress, events }));
  }, [child.id]);

  if (!current) return null;
  const stat = data ? subjectStats(current, data.progress, data.events, now()) : null;
  return (
    <div class="stack" style={{ gap: '12px' }}>
      <SlideChips label="מקצוע" options={subjects.map((s) => s.id)} value={current} render={(id) => learnCatalog.subject(id)!.name} onChange={setSubjectId} />
      {!stat && <p class="hint">טוען…</p>}
      {stat && <Summary stat={stat} grade={child.grade} childId={child.id} focus={child.focusTopics ?? []} />}
      {stat && (
        <section class="card stack">
          <h2 class="title" style={{ fontSize: '18px' }}>כל הנושאים</h2>
          {stat.topics.map((t) => (
            <TopicRow key={t.topicId} t={t} grade={child.grade} />
          ))}
        </section>
      )}
      <LearnSettings child={child} />
    </div>
  );
}

function Spark({ series }: { series: (number | null)[] }) {
  const pts = series.map((v, i) => (v === null ? null : { x: 5 + (i * 190) / Math.max(1, series.length - 1), v }));
  const vals = pts.filter(Boolean).map((p) => p!.v);
  if (vals.length < 2) return <p class="hint">עוד אין מספיק נתונים למגמה. היא תופיע אחרי כמה ימי למידה.</p>;
  const lo = Math.min(...vals), hi = Math.max(...vals, lo + 0.1);
  const y = (v: number) => 52 - ((v - lo) / (hi - lo)) * 44;
  const line = pts.filter(Boolean).map((p) => `${p!.x},${y(p!.v)}`).join(' ');
  return (
    <svg viewBox="0 0 200 60" width="100%" height="60" preserveAspectRatio="none" role="img" aria-label="מגמת הרמה ב-4 השבועות האחרונים" style={{ direction: 'ltr' }}>
      <polyline fill="none" stroke="var(--primary)" stroke-width="3" points={line} />
    </svg>
  );
}

function Summary({ stat, grade, childId, focus }: { stat: SubjectStat; grade: number; childId: string; focus: string[] }) {
  const weakTopic = [...stat.topics].filter((t) => t.skills.some((s) => (s.accuracy ?? 1) < 0.6 && s.answers >= 5))[0];
  const up = stat.change !== null && stat.change > 0.05;
  const down = stat.change !== null && stat.change < -0.05;
  return (
    <>
      <section class="card stack">
        <div class="row between">
          <div>
            <div class="small muted">רמה כללית</div>
            <div class="big-title">{levelText(stat.level)}</div>
          </div>
          {stat.change !== null && <span class={`pill ${down ? 'bad' : 'ok'}`}>{up ? '↗' : down ? '↘' : '→'} {stat.change > 0 ? '+' : ''}{stat.change.toFixed(1)} ב-4 שבועות</span>}
        </div>
        <Spark series={stat.series} />
        <div class="small muted">{stat.minutesThisWeek} דקות למידה השבוע</div>
      </section>
      <section class="card stack">
        <h2 class="title" style={{ fontSize: '17px' }}>🌟 הולך מצוין</h2>
        <p class="small muted">{stat.strong.length ? stat.strong.slice(0, 3).join(' · ') : 'עוד מוקדם לדעת. הנתונים יופיעו אחרי כמה שיעורים.'}</p>
        <h2 class="title" style={{ fontSize: '17px' }}>🧩 כדאי לעזור</h2>
        <p class="small muted">{stat.weak.length ? stat.weak.slice(0, 3).join(' · ') : 'אין כרגע מיומנות שצריכה עזרה.'}</p>
        {weakTopic && !focus.includes(weakTopic.topicId) && (
          <button class="btn secondary" onClick={() => void updateChild(childId, { focusTopics: [...focus, weakTopic.topicId] })}>
            להתמקד השבוע ב{weakTopic.name}
          </button>
        )}
        {weakTopic && focus.includes(weakTopic.topicId) && <p class="small">✔ {weakTopic.name} נמצא עכשיו במיקוד.</p>}
      </section>
      <span class="hidden" data-grade={grade} />
    </>
  );
}


/** Mission length, focus topics and the engine view. */
function LearnSettings({ child }: { child: Child }) {
  const fam = family.value!;
  const [picking, setPicking] = useState(false);
  const focus = child.focusTopics ?? [];
  const refresh = async () => {
    if (child.id === activeChild.value?.id) await refreshLearnState();
  };
  const toggleFocus = async (id: string) => {
    await updateChild(child.id, { focusTopics: focus.includes(id) ? focus.filter((f) => f !== id) : [...focus, id] });
    await refresh();
  };
  const clearFocus = async () => {
    await updateChild(child.id, { focusTopics: [] });
    await refresh();
  };
  return (
    <section class="card stack">
      <h2 class="title" style={{ fontSize: '18px' }}>הגדרות למידה</h2>
      <div class="field">
        <label>אורך משימה יומית</label>
        <Chips label="אורך משימה" options={[3, 6, 10] as const} value={child.sessionMinutes ?? fam.settings.sessionMinutes} render={(m) => `${m} דק׳`} onChange={(m) => void updateChild(child.id, { sessionMinutes: m })} />
      </div>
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

function TopicRow({ t, grade }: { t: TopicStat; grade: number }) {
  return (
    <details class="stat-topic">
      <summary>
        <span class="grow">{t.name}</span>
        {t.guessing && <span class="pill guess">ניחושים</span>}
        <span class={`pill ${tone(t.level, grade)}`}>{t.level === null ? 'עוד לא התחיל' : t.level.toFixed(1)}</span>
      </summary>
      {t.skills.length === 0 && <p class="small muted">עוד אין תשובות בנושא הזה.</p>}
      {t.skills.map((s) => (
        <div key={s.skillId} class="stat-skill">
          <div class="row between">
            <span class="small" style={{ fontWeight: 700 }}>{s.name}</span>
            {s.guessing && <span class="pill guess">ניחושים</span>}
          </div>
          <div class="bar" role="img" aria-label={`דיוק ${pct(s.accuracy)}`}><i style={{ width: `${Math.round((s.accuracy ?? 0) * 100)}%` }} /></div>
          <div class="small muted">דיוק {pct(s.accuracy)} · {s.answers} תשובות · {s.minutes} דק׳</div>
        </div>
      ))}
    </details>
  );
}
