import { useState } from 'preact/hooks';
import {
  activeChild,
  addChild,
  changeParentPassword,
  checkParentPassword,
  children,
  parentUnlocked,
  removeChild,
  audioOf,
  setActiveChild,
  setChildAudio,
  updateChild,
  wipeEverything
} from '@/app/state';
import { Chips, PasswordInput, Sheet, Toggle } from '@/ui/controls';
import { Icon } from '@/ui/icons';
import { ChildForm } from '../onboarding/ChildForm';
import { world } from '@/world/catalog';
import { Companion } from '@/companion/Companion';
import { gradeName } from '@/i18n/text';
import { speak } from '@/core/audio/voice';
import { waitingByChild } from '@/tasks/service';
import { ChildSwitcher, viewedChild } from './ChildSwitcher';
import { MIN_PASSWORD_LENGTH, passwordProblem } from '@/core/auth/password';
import type { Child } from '@/core/data/types';
import { go } from '@/app/router';
import { APP_VERSION, PREVIEW } from '@/app/version';
import { parentPanels } from '@/app/sections';

type Open = null | { kind: 'addChild' } | { kind: 'editChild'; child: Child } | { kind: 'password' } | { kind: 'wipe' };

export function ParentHome() {
  const [open, setOpen] = useState<Open>(null);
  const kids = children.value;
  const viewed = viewedChild();
  const viewedWaiting = viewed ? (waitingByChild.value[viewed.id] ?? 0) : 0;
  const audio = audioOf(viewed);
  const close = () => setOpen(null);

  return (
    <div class="stack" style={{ gap: '16px', maxWidth: '760px', width: '100%', alignSelf: 'center' }}>
      <div class="row between">
        <h1 class="big-title">אזור ההורים</h1>
        <button
          class="btn secondary"
          onClick={() => {
            parentUnlocked.value = false;
            go('/home');
          }}
        >
          <Icon name="lock" size={20} /> נעילה
        </button>
      </div>

      <ChildSwitcher onAdd={() => setOpen({ kind: 'addChild' })} />

      <button class="card stat-card" onClick={() => go('/parent/tasks')}>
        <div class="row between">
          <h2 class="title" style={{ fontSize: '19px' }}>
            <Icon name="tasks" size={22} /> משימות ופרסים
          </h2>
          {viewedWaiting > 0 ? <span class="pill warn">{viewedWaiting} מחכות לאישור</span> : <Icon name="next" />}
        </div>
        <p class="small muted">להקצות משימות, לאשר, ולעקוב אחרי מטבעות, כרטיסים ו-₪ של {viewed?.name}.</p>
      </button>
      <button class="card stat-card" onClick={() => go('/parent/stats')}>
        <div class="row between">
          <h2 class="title" style={{ fontSize: '19px' }}>
            <Icon name="chart" size={22} /> נתונים והתקדמות
          </h2>
          <Icon name="next" />
        </div>
        <p class="small muted">רמה בכל מקצוע, מה הולך טוב ובמה כדאי לעזור, ל{viewed?.name}.</p>
      </button>

      <section class="card stack">
        <h2 class="title" style={{ fontSize: '19px' }}>ילדים</h2>
        {kids.map((k) => {
          const c = world.creature(k.companionId);
          return (
            <button key={k.id} class="list-item" onClick={() => setOpen({ kind: 'editChild', child: k })}>
              {c ? <Companion creature={c} mood="idle" size={48} still /> : <Icon name="user" size={32} />}
              <div class="grow">
                <div style={{ fontWeight: 700, fontSize: '17px' }}>{k.name}</div>
                <div class="small muted">
                  גיל {k.age} · {gradeName(k.grade)}
                  {c ? ` · ${c.name}` : ''}
                </div>
              </div>
              <span class="link-btn" aria-hidden="true">עריכה</span>
            </button>
          );
        })}
        <button class="btn secondary block" onClick={() => setOpen({ kind: 'addChild' })}>
          <Icon name="plus" size={20} /> הוספת ילד
        </button>
        {kids.length > 1 && (
          <div class="field">
            <label>מי משתמש עכשיו במכשיר?</label>
            <Chips label="ילד פעיל" options={kids.map((k) => k.id)} value={activeChild.value?.id ?? null} render={(id) => kids.find((k) => k.id === id)!.name} onChange={(id) => void setActiveChild(id)} />
          </div>
        )}
      </section>

      {parentPanels
        .all()
        .sort((a, b) => a.order - b.order)
        .map((p, i) => (
          <p.component key={i} />
        ))}

      <section class="card stack">
        <h2 class="title" style={{ fontSize: '19px' }}>צליל וקול · {viewed?.name}</h2>
        <div class="row between">
          <span>צלילים</span>
          <Toggle label="צלילים" checked={audio.sound} onChange={(v) => viewed && void setChildAudio(viewed.id, { sound: v })} />
        </div>
        <div class="row between">
          <span>הקראה בקול (שאלות, מספרים ודברי החבר)</span>
          <Toggle label="הקראה בקול" checked={audio.voice} onChange={(v) => viewed && void setChildAudio(viewed.id, { voice: v })} />
        </div>
        <div class="field">
          <label>מהירות הקול</label>
          <Chips label="מהירות" options={[0.8, 1, 1.15]} value={audio.rate} render={(r) => (r < 1 ? 'איטי' : r > 1 ? 'מהיר' : 'רגיל')} onChange={(r) => viewed && void setChildAudio(viewed.id, { rate: r })} />
        </div>
        <button class="btn secondary" onClick={() => void speak('שלום! ככה אני נשמע. שבע ועוד חמש שווה שתים עשרה.')}>
          <Icon name="soundOn" size={20} /> בדיקת קול
        </button>
        <p class="hint">אם אין קול בעברית: בהגדרות המכשיר, תחת "המרת טקסט לדיבור", מתקינים את חבילת השפה עברית.</p>
      </section>

      <section class="card stack">
        <h2 class="title" style={{ fontSize: '19px' }}>אבטחה ונתונים</h2>
        <button class="list-item" onClick={() => setOpen({ kind: 'password' })}>
          <Icon name="key" />
          <span class="grow">שינוי סיסמת הורים</span>
        </button>
        <p class="hint">כל הנתונים נשמרים רק במכשיר הזה. גיבוי וחיבור לטלפון של ההורה יתווספו בהמשך.</p>
        <button class="btn danger" onClick={() => setOpen({ kind: 'wipe' })}>
          <Icon name="trash" size={20} /> מחיקת כל הנתונים
        </button>
      </section>

      <p class="hint center">EduFlow {APP_VERSION}{PREVIEW ? ' · גרסת בדיקה' : ''}{PREVIEW && __TEST_PR__ ? ` (PR ${__TEST_PR__})` : ''}</p>

      {open?.kind === 'addChild' && (
        <Sheet title="ילד חדש" onClose={close}>
          <ChildForm
            submitLabel="הוספה"
            onSubmit={async (input) => {
              await addChild(input);
              close();
              // The new child picks a companion next time the kid screens open.
              parentUnlocked.value = false;
              go('/home');
            }}
            onCancel={close}
          />
        </Sheet>
      )}
      {open?.kind === 'editChild' && <EditChild child={open.child} onClose={close} />}
      {open?.kind === 'password' && <ChangePassword onClose={close} />}
      {open?.kind === 'wipe' && <Wipe onClose={close} />}
    </div>
  );
}

function EditChild({ child, onClose }: { child: Child; onClose: () => void }) {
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

function ChangePassword({ onClose }: { onClose: () => void }) {
  const [current, setCurrent] = useState('');
  const [pw, setPw] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  const save = async () => {
    if (!(await checkParentPassword(current))) return setError('הסיסמה הנוכחית לא נכונה.');
    const problem = passwordProblem(pw, confirm);
    if (problem === 'short') return setError(`לפחות ${MIN_PASSWORD_LENGTH} תווים.`);
    if (problem === 'mismatch') return setError('הסיסמאות החדשות לא זהות.');
    await changeParentPassword(pw);
    setDone(true);
  };

  return (
    <Sheet title="שינוי סיסמת הורים" onClose={onClose}>
      {done ? (
        <>
          <p style={{ fontSize: '18px' }}>הסיסמה עודכנה.</p>
          <button class="btn block" onClick={onClose}>סגירה</button>
        </>
      ) : (
        <>
          <div class="field">
            <label for="cur-pw">סיסמה נוכחית</label>
            <PasswordInput id="cur-pw" value={current} onInput={(v) => { setCurrent(v); setError(''); }} autoFocus />
          </div>
          <div class="field">
            <label for="n-pw">סיסמה חדשה</label>
            <PasswordInput id="n-pw" value={pw} onInput={(v) => { setPw(v); setError(''); }} />
          </div>
          <div class="field">
            <label for="n-pw2">שוב, לאימות</label>
            <PasswordInput id="n-pw2" value={confirm} onInput={(v) => { setConfirm(v); setError(''); }} onEnter={save} />
          </div>
          <p class="error" role="alert">{error}</p>
          <button class="btn block" disabled={!current || !pw || !confirm} onClick={save}>שמירה</button>
        </>
      )}
    </Sheet>
  );
}

function Wipe({ onClose }: { onClose: () => void }) {
  const [pw, setPw] = useState('');
  const [error, setError] = useState('');
  return (
    <Sheet title="מחיקת כל הנתונים" onClose={onClose}>
      <p>זה מוחק מהמכשיר את כל הילדים, ההתקדמות, החברים והפרסים. אי אפשר לבטל.</p>
      <div class="field">
        <label for="wipe-pw">סיסמת הורים לאישור</label>
        <PasswordInput id="wipe-pw" value={pw} onInput={(v) => { setPw(v); setError(''); }} />
      </div>
      <p class="error" role="alert">{error}</p>
      <button
        class="btn danger block"
        disabled={!pw}
        onClick={async () => {
          if (!(await checkParentPassword(pw))) return setError('הסיסמה לא נכונה.');
          await wipeEverything();
          go('/', { replace: true });
        }}
      >
        מחיקה לצמיתות
      </button>
    </Sheet>
  );
}
