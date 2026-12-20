import { useState } from 'preact/hooks';
import { activeChild } from '@/app/state';
import { TopBar } from '@/ui/TopBar';
import { Companion } from '@/companion/Companion';
import { world } from '@/world/catalog';
import { Icon } from '@/ui/icons';
import { Sheet } from '@/ui/controls';
import { play } from '@/core/audio/sound';
import { fill } from '@/i18n/text';
import { moneyEvents, money, markDone, todayItems } from '../service';
import { rewardLine, shekel } from '../logic';
import type { TodayItem } from '../logic';
import type { Reward } from '../types';
import { wallet } from '@/core/wallet';

const STATE_TEXT = { todo: '', waiting: 'מחכה לאישור של ההורים', returned: '', approved: 'אושר!' } as const;

/** The child's task list for today. Never scrolls: long lists turn into pages with ‹ › and dots. */
export function KidTasks() {
  const child = activeChild.value;
  const [page, setPage] = useState(0);
  const [box, setBox] = useState(false);
  if (!child) return null;
  const creature = world.creature(child.companionId);
  const ctx = { name: child.name, addressing: child.addressing, me: creature?.name, creature: creature?.pronoun };
  const items = todayItems.value;
  const size = typeof innerHeight !== 'undefined' && innerHeight < 700 ? 3 : 4;
  const pages = Math.max(1, Math.ceil(items.length / size));
  const at = Math.min(page, pages - 1);
  const shown = items.slice(at * size, at * size + size);
  const left = items.filter((i) => i.state === 'todo' || i.state === 'returned').length;
  const line = !items.length
    ? 'אין היום משימות. אפשר ללמוד או לשחק!'
    : left === 0
      ? 'סיימת הכול להיום. כל הכבוד!'
      : left === 1
        ? 'נשארה עוד משימה אחת.'
        : `נשארו ${left} משימות.`;

  return (
    <>
      <TopBar streak={0} />
      <div class="kid-tasks">
        <div class="map-mentor">
          {creature && <Companion creature={creature} mood={left === 0 && items.length ? 'happy' : 'idle'} size={60} />}
          <div class="bubble lesson-bubble" aria-live="polite">{fill(line, ctx)}</div>
        </div>

        <div class="task-list">
          {shown.map((i) => (
            <TaskCard key={i.task.id} item={i} />
          ))}
        </div>

        <div class="row between">
          <button class="icon-btn" aria-label="הקודם" disabled={at === 0} onClick={() => setPage(at - 1)}>
            <Icon name="back" />
          </button>
          <div class="picker-dots" aria-hidden="true" style={{ visibility: pages > 1 ? 'visible' : 'hidden' }}>
            {Array.from({ length: pages }, (_, n) => (
              <span key={n} class={n === at ? 'on' : ''} />
            ))}
          </div>
          <button class="icon-btn" aria-label="הבא" disabled={at >= pages - 1} onClick={() => setPage(at + 1)}>
            <Icon name="next" />
          </button>
        </div>

        <button class="btn secondary block" onClick={() => setBox(true)}>
          <Icon name="box" size={22} /> תיבת האוצרות
        </button>
      </div>
      {box && <TreasureBox onClose={() => setBox(false)} />}
    </>
  );
}

function TaskCard({ item }: { item: TodayItem }) {
  const { task, state, run } = item;
  const r: Reward = task.reward;
  return (
    <div class={`task-card ${state}`}>
      <div class="task-icon">
        <Icon name={task.icon} size={26} />
      </div>
      <div class="grow">
        <div class="task-title">{task.title}</div>
        <div class="small muted">{state === 'returned' ? (run?.note ?? 'כמעט! נסו שוב') : (STATE_TEXT[state] || rewardLine(r))}</div>
      </div>
      {(state === 'todo' || state === 'returned') && task.verify === 'parent' && (
        <button
          class="btn small"
          onClick={() => {
            play('pop');
            void markDone(task);
          }}
        >
          <Icon name="check" size={18} /> עשיתי!
        </button>
      )}
      {(state === 'todo' || state === 'returned') && task.verify !== 'parent' && <span class="small muted">נבדק לבד</span>}
      {state === 'approved' && <Icon name="check" color="#1F9D74" />}
    </div>
  );
}

/** Everything the child earned: coins, tickets, and the real money the parent owes (tracked only). */
function TreasureBox({ onClose }: { onClose: () => void }) {
  const w = wallet.value;
  const m = money.value;
  const recent = moneyEvents.value.slice(-8).reverse();
  return (
    <Sheet title="תיבת האוצרות" onClose={onClose}>
      <div class="stack">
        <div class="row" style={{ gap: '10px' }}>
          <div class="card grow center"><div class="big-title">{w.coins}</div><div class="small muted">מטבעות</div></div>
          <div class="card grow center"><div class="big-title">{w.tickets}</div><div class="small muted">כרטיסים</div></div>
        </div>
        {(m.earned > 0 || m.paid > 0) && (
          <div class="card center">
            <div class="big-title">{shekel(m.owed)} ₪</div>
            <div class="small muted">ההורים עוד חייבים לך. שולם עד עכשיו: {shekel(m.paid)} ₪</div>
          </div>
        )}
        {recent.length > 0 && (
          <div class="stack" style={{ gap: '6px' }}>
            <div class="small muted">הפרסים האחרונים</div>
            {recent.map((e) => {
              const d = e.data as Partial<Reward> & { taskId?: string };
              const paid = e.type === 'money.paid';
              return (
                <div key={e.id} class="row between small">
                  <span>{paid ? 'ההורים שילמו' : d.taskId ? 'משימה שאושרה' : 'למידה'}</span>
                  <span>{paid ? `${shekel(d.agorot ?? 0)} ₪` : rewardLine({ coins: d.coins ?? 0, tickets: d.tickets ?? 0, agorot: d.agorot ?? 0 })}</span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </Sheet>
  );
}
