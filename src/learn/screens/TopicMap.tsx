import { useEffect, useRef, useState } from 'preact/hooks';
import { activeChild } from '@/app/state';
import { go } from '@/app/router';
import { world } from '@/world/catalog';
import { Companion } from '@/companion/Companion';
import { fill, type TextContext } from '@/i18n/text';
import { play } from '@/core/audio/sound';
import { speak } from '@/core/audio/voice';
import { Icon } from '@/ui/icons';
import { TopBar } from '@/ui/TopBar';
import { learnCatalog } from '../catalog';
import { accessFor } from '../engine/planner';
import { progress, todaysTopic } from '../service';
import { emptyProgress } from '../engine/progress';
import type { Topic } from '../types';

/**
 * The learning map: a row of subjects and that subject's topics as cards.
 * Cards page sideways (‹ › and dots) when they don't all fit, so the page never scrolls.
 */
export function TopicMap() {
  const child = activeChild.value!;
  const creature = world.creature(child.companionId) ?? world.starters()[0];
  const ctx: TextContext = { name: child.name, addressing: child.addressing, me: creature.name, creature: creature.pronoun };
  const subjects = learnCatalog.subjects();
  const recommended = todaysTopic();
  const [subject, setSubject] = useState(recommended?.subject ?? subjects[0]?.id ?? '');
  const [page, setPage] = useState(0);
  const [line, setLine] = useState(() => fill('איזה נושא {g:בא לך|בא לך} היום? הכוכב הוא ההמלצה שלי.', ctx));
  const p = progress.value ?? emptyProgress(child.id);
  const topics = learnCatalog.topics(subject);

  const grid = useRef<HTMLDivElement>(null);
  const [perPage, setPerPage] = useState(6);
  const [cols, setCols] = useState(2);
  useEffect(() => {
    const el = grid.current;
    if (!el) return;
    const measure = () => {
      const c = Math.max(2, Math.min(4, Math.floor(el.clientWidth / 170)));
      const r = Math.max(1, Math.floor((el.clientHeight + 10) / 86));
      setCols(c);
      setPerPage(c * r);
    };
    measure();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    ro?.observe(el);
    return () => ro?.disconnect();
  }, []);

  const pages = Math.max(1, Math.ceil(topics.length / perPage));
  const current = Math.min(page, pages - 1);
  const shown = topics.slice(current * perPage, current * perPage + perPage);

  const open = (t: Topic) => {
    const access = accessFor(t, child.grade, p, child.focusTopics);
    if (access.state === 'open') {
      play('pop');
      go(`/lesson/${t.id}`);
      return;
    }
    play('soft');
    const text =
      access.state === 'soon'
        ? fill('{me} עוד {c:מכין|מכינה} את הנושא הזה. הוא יגיע בקרוב!', ctx)
        : access.state === 'focus'
          ? fill(`כרגע מתמקדים ב${access.topics.map((x) => x.name).join(' וב')}. אחר כך גם הנושא הזה נפתח.`, ctx)
          : fill(`הנושא הזה נפתח אחרי שמתקדמים ב${access.missing.map((m) => m.topic.name).join(' וב')}.`, ctx);
    setLine(text);
    void speak(text);
  };

  return (
    <>
      <TopBar streak={0} />
      <div class="map">
        <div class="map-mentor">
          <Companion creature={creature} mood="idle" size={60} />
          <div class="bubble lesson-bubble" aria-live="polite">
            {line}
          </div>
        </div>
        {subjects.length > 1 && (
          <div class="chips map-subjects" role="tablist">
            {subjects.map((s) => (
              <button
                key={s.id}
                class="chip"
                role="tab"
                aria-pressed={s.id === subject}
                onClick={() => {
                  setSubject(s.id);
                  setPage(0);
                }}
              >
                {s.name}
              </button>
            ))}
          </div>
        )}
        <div class="map-grid" ref={grid} style={{ '--cols': cols }}>
          {shown.map((t) => {
            const a = accessFor(t, child.grade, p, child.focusTopics);
            const star = recommended?.id === t.id;
            return (
              <button key={t.id} class={`topic-card ${a.state === 'focus' ? 'locked' : a.state}${star ? ' star' : ''}`} onClick={() => open(t)}>
                <span class="topic-icon">
                  <Icon name={a.state === 'locked' || a.state === 'focus' ? 'lock' : t.icon} />
                </span>
                <span class="topic-name">{t.name}</span>
                {star && (
                  <span class="topic-badge">
                    <Icon name="star" size={14} /> מומלץ
                  </span>
                )}
                {a.state === 'soon' && <span class="topic-badge soon">בקרוב</span>}
              </button>
            );
          })}
        </div>
        {pages > 1 && (
          <div class="row map-pager">
            <button class="picker-arrow" aria-label="הקודם" disabled={current === 0} onClick={() => setPage(current - 1)}>
              <Icon name="back" />
            </button>
            <div class="picker-dots">
              {Array.from({ length: pages }, (_, i) => (
                <span key={i} class={i === current ? 'on' : ''} />
              ))}
            </div>
            <button class="picker-arrow" aria-label="הבא" disabled={current === pages - 1} onClick={() => setPage(current + 1)}>
              <Icon name="next" />
            </button>
          </div>
        )}
      </div>
    </>
  );
}
