import { useState } from 'preact/hooks';
import {
  activeChild,
  addChild,
  changeParentPassword,
  checkParentPassword,
  children,
  family,
  parentUnlocked,
  removeChild,
  savePrefs,
  setActiveChild,
  updateChild,
  updateFamilySettings,
  wipeEverything
} from '@/app/state';
import { Chips, PasswordInput, Sheet, Toggle } from '@/ui/controls';
import { Icon } from '@/ui/icons';
import { ChildForm } from '../onboarding/ChildForm';
import { world } from '@/world/catalog';
import { Companion } from '@/companion/Companion';
import { gradeName } from '@/i18n/text';
import { soundOn } from '@/core/audio/sound';
import { speak, voiceOn, voiceRate } from '@/core/audio/voice';
import { MIN_PASSWORD_LENGTH, passwordProblem } from '@/core/auth/password';
import type { Child } from '@/core/data/types';
import { go } from '@/app/router';
import { APP_VERSION, PREVIEW } from '@/app/version';

type Open = null | { kind: 'addChild' } | { kind: 'editChild'; child: Child } | { kind: 'password' } | { kind: 'wipe' };

export function ParentHome() {
  const [open, setOpen] = useState<Open>(null);
  const fam = family.value!;
  const kids = children.value;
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

      <section class="card stack">
        <h2 class="title" style={{ fontSize: '19px' }}>משימות, פרסים ודוחות</h2>
        <p class="hint">הקצאת משימות, אישור, מטבעות, כרטיסים, מעקב ₪ ודוחות התקדמות מגיעים בעדכון 4 של התוכנית.</p>
      </section>

      <section class="card stack">
        <h2 class="title" style={{ fontSize: '19px' }}>למידה</h2>
        <div class="field">
          <label>אורך שיעור יומי</label>
          <Chips label="אורך שיעור" options={[3, 6, 10] as const} value={fam.settings.sessionMinutes} render={(m) => `${m} דק׳`} onChange={(m) => void updateFamilySettings({ sessionMinutes: m })} />
        </div>
      </section>

      <section class="card stack">
        <h2 class="title" style={{ fontSize: '19px' }}>צליל וקול</h2>
        <div class="row between">
          <span>צלילים</span>
          <Toggle label="צלילים" checked={soundOn.value} onChange={(v) => { soundOn.value = v; void savePrefs(); }} />
        </div>
        <div class="row between">
          <span>הקראה בקול (שאלות, מספרים ודברי החבר)</span>
          <Toggle label="הקראה בקול" checked={voiceOn.value} onChange={(v) => { voiceOn.value = v; void savePrefs(); }} />
        </div>
        <div class="field">
          <label>מהירות הקול</label>
          <Chips label="מהירות" options={[0.8, 1, 1.15]} value={voiceRate.value} render={(r) => (r < 1 ? 'איטי' : r > 1 ? 'מהיר' : 'רגיל')} onChange={(r) => { voiceRate.value = r; void savePrefs(); }} />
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
