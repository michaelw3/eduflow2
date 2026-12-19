import { useState } from 'preact/hooks';
import { go } from '@/app/router';
import { children } from '@/app/state';
import { ChildSwitcher, viewedChild } from '@/screens/parent/ChildSwitcher';
import { Chips, Sheet } from '@/ui/controls';
import { Icon } from '@/ui/icons';
import { autoRules } from '../autoRules';
import { taskTemplates } from '../catalog';
import { rewardLine, shekel } from '../logic';
import { addTask, approve, deleteTask, money, payOut, runs, sendBack, tasks, updateTask, waiting, type TaskInput } from '../service';
import type { Repeat, Task } from '../types';

const DAYS = ['א', 'ב', 'ג', 'ד', 'ה', 'ו', 'ש'];
const REPEAT_TEXT: Record<Repeat, string> = { once: 'פעם אחת', daily: 'כל יום', weekdays: 'בימים מסוימים' };

type Open = null | { kind: 'new' } | { kind: 'form'; initial: TaskInput; editing?: Task } | { kind: 'pay' };

/** Parent: the child's tasks, what waits for approval, and the money owed. Everything is for the child in the switcher. */
export function ParentTasks() {
  const child = viewedChild();
  const [open, setOpen] = useState<Open>(null);
  if (!child) return null;
  const byId = new Map(tasks.value.map((t) => [t.id, t]));
  const close = () => setOpen(null);
  const m = money.value;

  return (
    <div class="stack" style={{ gap: '12px', maxWidth: '760px', width: '100%', alignSelf: 'center' }}>
      <div class="row" style={{ gap: '8px' }}>
        <button class="btn secondary small" onClick={() => go('/parent')}>
          <Icon name="back" size={18} /> חזרה
        </button>
        <h1 class="big-title">משימות · {child.name}</h1>
      </div>
      <ChildSwitcher />

      <section class="card stack">
        <h2 class="title" style={{ fontSize: '18px' }}>מחכות לאישור {waiting.value.length > 0 && <span class="pill warn">{waiting.value.length}</span>}</h2>
        {waiting.value.length === 0 && <p class="hint">אין כרגע משימות שמחכות. כשהילד לוחץ "עשיתי!" הן יופיעו כאן.</p>}
        {waiting.value.map((r) => {
          const t = byId.get(r.taskId);
          if (!t) return null;
          return (
            <div key={r.id} class="stack" style={{ gap: '6px' }}>
              <div class="row between">
                <span style={{ fontWeight: 700 }}>{t.title}</span>
                <span class="small muted">{rewardLine(t.reward)}</span>
              </div>
              <div class="row" style={{ gap: '8px' }}>
                <button class="btn small" onClick={() => void approve(t, r)}>
                  <Icon name="check" size={18} /> אישור
                </button>
                <button class="btn secondary small" onClick={() => void sendBack(r, '')}>
                  כמעט, שוב
                </button>
              </div>
            </div>
          );
        })}
      </section>

      <section class="card stack">
        <div class="row between">
          <h2 class="title" style={{ fontSize: '18px' }}>כסף (₪)</h2>
          <span class="big-title">{shekel(m.owed)} ₪</span>
        </div>
        <p class="hint">נצבר ממשימות שאושרו. האפליקציה רק סופרת: את הכסף האמיתי נותנים בעצמכם.</p>
        <p class="small muted">נצבר בסך הכול {shekel(m.earned)} ₪ · שולם {shekel(m.paid)} ₪</p>
        {m.owed > 0 && (
          <div class="row" style={{ gap: '8px' }}>
            <button class="btn small" onClick={() => void payOut(child.id, m.owed)}>שילמתי הכול</button>
            <button class="btn secondary small" onClick={() => setOpen({ kind: 'pay' })}>שילמתי סכום אחר</button>
          </div>
        )}
      </section>

      <section class="card stack">
        <h2 class="title" style={{ fontSize: '18px' }}>המשימות של {child.name}</h2>
        {tasks.value.length === 0 && <p class="hint">עוד אין משימות. אפשר להתחיל ממשימה מוכנה.</p>}
        {tasks.value.map((t) => (
          <div key={t.id} class="list-item">
            <Icon name={t.icon} />
            <button class="grow" style={{ textAlign: 'start' }} onClick={() => setOpen({ kind: 'form', initial: toInput(t), editing: t })}>
              <div style={{ fontWeight: 700 }}>{t.title}{!t.active && ' (מושהית)'}</div>
              <div class="small muted">{repeatText(t)} · {rewardLine(t.reward) || 'בלי פרס'}{t.verify !== 'parent' ? ' · נבדקת לבד' : ''}</div>
            </button>
          </div>
        ))}
        <button class="btn block" onClick={() => setOpen({ kind: 'new' })}>
          <Icon name="plus" size={20} /> משימה חדשה
        </button>
      </section>
      <span class="hidden" data-kids={children.value.length} data-runs={runs.value.length} />

      {open?.kind === 'new' && <NewTask onClose={close} onPick={(initial) => setOpen({ kind: 'form', initial })} />}
      {open?.kind === 'form' && (
        <TaskForm
          initial={open.initial}
          editing={open.editing}
          onClose={close}
          onSave={async (input) => {
            if (open.editing) await updateTask(open.editing, input);
            else await addTask(child.id, input);
            close();
          }}
        />
      )}
      {open?.kind === 'pay' && <PayAmount max={m.owed} onClose={close} onPay={async (a) => { await payOut(child.id, a); close(); }} />}
    </div>
  );
}

const toInput = (t: Task): TaskInput => ({ title: t.title, icon: t.icon, repeat: t.repeat, days: t.days, verify: t.verify, reward: t.reward });
const repeatText = (t: Task) => (t.repeat === 'weekdays' ? `בימים ${t.days.map((d) => DAYS[d]).join(' ')}` : REPEAT_TEXT[t.repeat]);

function NewTask({ onClose, onPick }: { onClose: () => void; onPick: (i: TaskInput) => void }) {
  return (
    <Sheet title="משימה חדשה" onClose={onClose}>
      <div class="stack" style={{ gap: '8px' }}>
        {taskTemplates().map((t) => (
          <button key={t.id} class="list-item" onClick={() => onPick({ title: t.title, icon: t.icon, repeat: t.repeat, days: t.repeat === 'weekdays' ? [0, 1, 2, 3, 4] : [], verify: t.verify, reward: t.reward })}>
            <Icon name={t.icon} />
            <div class="grow" style={{ textAlign: 'start' }}>
              <div style={{ fontWeight: 700 }}>{t.title}</div>
              <div class="small muted">{rewardLine(t.reward) || 'בלי פרס'}</div>
            </div>
          </button>
        ))}
        <button class="btn secondary block" onClick={() => onPick({ title: '', icon: 'tasks', repeat: 'daily', days: [], verify: 'parent', reward: { coins: 5, tickets: 0, agorot: 0 } })}>
          משימה משלי
        </button>
      </div>
    </Sheet>
  );
}

function TaskForm({ initial, editing, onClose, onSave }: { initial: TaskInput; editing?: Task; onClose: () => void; onSave: (i: TaskInput) => Promise<void> }) {
  const [title, setTitle] = useState(initial.title);
  const [repeat, setRepeat] = useState<Repeat>(initial.repeat);
  const [days, setDays] = useState<number[]>(initial.days);
  const [verify, setVerify] = useState(initial.verify);
  const [coins, setCoins] = useState(String(initial.reward.coins));
  const [tickets, setTickets] = useState(String(initial.reward.tickets));
  const [shekels, setShekels] = useState(initial.reward.agorot ? shekel(initial.reward.agorot) : '');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const n = (v: string) => Math.max(0, Math.min(100, Math.round(Number(v) || 0)));
  const valid = title.trim().length > 0 && (repeat !== 'weekdays' || days.length > 0);
  const rules = ['parent', ...autoRules.ids()];

  return (
    <Sheet title={editing ? 'עריכת משימה' : 'משימה חדשה'} onClose={onClose}>
      <div class="stack">
        <div class="field">
          <label for="task-title">מה צריך לעשות?</label>
          <input id="task-title" class="input" value={title} onInput={(e) => setTitle((e.target as HTMLInputElement).value)} maxLength={60} />
        </div>
        <div class="field">
          <label>מתי</label>
          <Chips label="מתי" options={['once', 'daily', 'weekdays'] as Repeat[]} value={repeat} render={(r) => REPEAT_TEXT[r]} onChange={setRepeat} />
        </div>
        {repeat === 'weekdays' && (
          <div class="chips" role="group" aria-label="ימים">
            {DAYS.map((d, i) => (
              <button key={d} class="chip" aria-pressed={days.includes(i)} onClick={() => setDays(days.includes(i) ? days.filter((x) => x !== i) : [...days, i].sort())}>
                {d}
              </button>
            ))}
          </div>
        )}
        <div class="field">
          <label>איך בודקים</label>
          <Chips label="בדיקה" options={rules} value={verify} render={(r) => (r === 'parent' ? 'אני מאשר/ת' : autoRules.get(r)!.label)} onChange={setVerify} />
        </div>
        <div class="row" style={{ gap: '8px' }}>
          <div class="field grow"><label for="t-coins">מטבעות</label><input id="t-coins" class="input" inputMode="numeric" value={coins} onInput={(e) => setCoins((e.target as HTMLInputElement).value)} /></div>
          <div class="field grow"><label for="t-tickets">כרטיסים</label><input id="t-tickets" class="input" inputMode="numeric" value={tickets} onInput={(e) => setTickets((e.target as HTMLInputElement).value)} /></div>
          <div class="field grow"><label for="t-ils">₪</label><input id="t-ils" class="input" inputMode="decimal" value={shekels} placeholder="0" onInput={(e) => setShekels((e.target as HTMLInputElement).value)} /></div>
        </div>
        <button
          class="btn block"
          disabled={!valid}
          onClick={() => void onSave({ title: title.trim(), icon: initial.icon, repeat, days: repeat === 'weekdays' ? days : [], verify, reward: { coins: n(coins), tickets: Math.min(20, n(tickets)), agorot: Math.max(0, Math.min(100000, Math.round((Number(shekels.replace(',', '.')) || 0) * 100))) } })}
        >
          שמירה
        </button>
        {editing && (
          <div class="row" style={{ gap: '8px' }}>
            <button class="btn secondary small" onClick={async () => { await updateTask(editing, { active: !editing.active }); onClose(); }}>
              {editing.active ? 'השהיה' : 'הפעלה מחדש'}
            </button>
            {confirmDelete ? (
              <button class="btn danger small" onClick={async () => { await deleteTask(editing); onClose(); }}>כן, למחוק</button>
            ) : (
              <button class="link-btn" style={{ color: 'var(--warn)' }} onClick={() => setConfirmDelete(true)}>מחיקה</button>
            )}
          </div>
        )}
      </div>
    </Sheet>
  );
}

function PayAmount({ max, onClose, onPay }: { max: number; onClose: () => void; onPay: (agorot: number) => Promise<void> }) {
  const [v, setV] = useState('');
  const agorot = Math.round((Number(v.replace(',', '.')) || 0) * 100);
  return (
    <Sheet title="כמה שילמתם?" onClose={onClose}>
      <div class="field">
        <label for="pay-ils">סכום ב-₪ (עד {shekel(max)})</label>
        <input id="pay-ils" class="input" inputMode="decimal" value={v} onInput={(e) => setV((e.target as HTMLInputElement).value)} autoFocus />
      </div>
      <button class="btn block" disabled={agorot <= 0 || agorot > max} onClick={() => void onPay(agorot)}>
        שמירה
      </button>
    </Sheet>
  );
}
