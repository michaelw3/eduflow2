import { useEffect, useState } from 'preact/hooks';
import { getRepo, updateChild } from '@/app/state';
import { go } from '@/app/router';
import { now } from '@/core/clock';
import { gradeName } from '@/i18n/text';
import { learnCatalog } from '@/learn/catalog';
import type { Progress } from '@/learn/engine/progress';
import { subjectStats, type SubjectStat, type TopicStat } from '@/learn/stats';
import type { AppEvent } from '@/core/data/types';
import { SlideChips } from '@/ui/SlideChips';
import { Icon } from '@/ui/icons';
import { ChildSwitcher, viewedChild } from './ChildSwitcher';

const levelText = (lvl: number | null) => (lvl === null ? 'עוד לא התחיל' : lvl < 1 ? 'לפני כיתה א׳' : `${gradeName(Math.floor(lvl))} (${lvl.toFixed(1)})`);
const pct = (v: number | null) => (v === null ? '' : `${Math.round(v * 100)}%`);
const tone = (lvl: number | null, grade: number) => (lvl === null ? '' : lvl >= grade - 0.3 ? 'ok' : lvl >= grade - 1.5 ? 'warn' : 'bad');

/** "Data and progress": subject chips with a short summary, and the full detail one tap deeper. */
export function ParentStats({ path }: { path: string[] }) {
  const child = viewedChild();
  const [data, setData] = useState<{ progress?: Progress; events: AppEvent[] } | null>(null);
  const subjects = learnCatalog.subjects().filter((s) => learnCatalog.topics(s.id).some((t) => learnCatalog.skills(t.id).length));
  const subjectId = subjects.find((s) => s.id === path[0])?.id ?? subjects[0]?.id;

  useEffect(() => {
    if (!child) return;
    setData(null);
    const repo = getRepo();
    void Promise.all([repo.getProgress(child.id), repo.events({ childId: child.id, type: 'learn.answer' })]).then(([progress, events]) => setData({ progress, events }));
  }, [child?.id]);

  if (!child || !subjectId) return null;
  const detail = path.length > 1 && path[1] === 'detail';
  const stat = data ? subjectStats(subjectId, data.progress, data.events, now()) : null;
  const subject = learnCatalog.subject(subjectId)!;

  return (
    <div class="stack" style={{ gap: '12px', maxWidth: '760px', width: '100%', alignSelf: 'center' }}>
      <div class="row" style={{ gap: '8px' }}>
        <button class="btn secondary small" onClick={() => go(detail ? `/parent/stats/${subjectId}` : '/parent')}>
          <Icon name="back" size={18} /> חזרה
        </button>
        <h1 class="big-title">{detail ? `${subject.name} · ${child.name}` : 'נתונים והתקדמות'}</h1>
      </div>
      <ChildSwitcher />
      {!detail && <SlideChips label="מקצוע" options={subjects.map((s) => s.id)} value={subjectId} render={(id) => learnCatalog.subject(id)!.name} onChange={(id) => go(`/parent/stats/${id}`)} />}
      {!stat && <p class="hint">טוען…</p>}
      {stat && !detail && <Summary stat={stat} grade={child.grade} childId={child.id} focus={child.focusTopics ?? []} onDetail={() => go(`/parent/stats/${subjectId}/detail`)} />}
      {stat && detail && <Detail stat={stat} grade={child.grade} />}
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

function Summary({ stat, grade, childId, focus, onDetail }: { stat: SubjectStat; grade: number; childId: string; focus: string[]; onDetail: () => void }) {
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
      <button class="btn block" onClick={onDetail}>
        לפירוט המלא של {learnCatalog.subject(stat.subjectId)!.name}
      </button>
      <span class="hidden" data-grade={grade} />
    </>
  );
}

function Detail({ stat, grade }: { stat: SubjectStat; grade: number }) {
  return (
    <section class="card stack">
      <h2 class="title" style={{ fontSize: '18px' }}>כל הנושאים</h2>
      {stat.topics.map((t) => (
        <TopicRow key={t.topicId} t={t} grade={grade} />
      ))}
    </section>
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
