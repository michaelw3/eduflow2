import { useState } from 'preact/hooks';
import { activeChild, addChild, changeParentPassword, checkParentPassword, children, parentUnlocked, setActiveChild, wipeEverything } from '@/app/state';
import { Chips, PasswordInput, Sheet } from '@/ui/controls';
import { Icon } from '@/ui/icons';
import { ChildForm } from '../onboarding/ChildForm';
import { world } from '@/world/catalog';
import { Companion } from '@/companion/Companion';
import { gradeName } from '@/i18n/text';
import { MIN_PASSWORD_LENGTH, passwordProblem } from '@/core/auth/password';
import { go } from '@/app/router';
import { APP_VERSION, PREVIEW } from '@/app/version';
import { parentPanels } from '@/app/sections';
import { waitingByChild } from '@/tasks/service';

type Open = null | { kind: 'addChild' } | { kind: 'password' } | { kind: 'wipe' };

/** The family's parent area: only things that belong to the whole family. Everything about one child lives inside that child. */
export function ParentHome() {
  const [open, setOpen] = useState<Open>(null);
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
        <h2 class="title" style={{ fontSize: '19px' }}>הילדים</h2>
        {kids.map((k) => {
          const c = world.creature(k.companionId);
          const waiting = waitingByChild.value[k.id] ?? 0;
          return (
            <button key={k.id} class="list-item" onClick={() => go(`/parent/child/${k.id}`)}>
              {c ? <Companion creature={c} mood="idle" size={48} still /> : <Icon name="user" size={32} />}
              <div class="grow">
                <div style={{ fontWeight: 700, fontSize: '17px' }}>{k.name}</div>
                <div class="small muted">
                  גיל {k.age} · {gradeName(k.grade)}
                  {c ? ` · ${c.name}` : ''}
                </div>
              </div>
              {waiting > 0 && <span class="pill warn">{waiting} מחכות</span>}
              <Icon name="next" />
            </button>
          );
        })}
        <button class="btn secondary block" onClick={() => setOpen({ kind: 'addChild' })}>
          <Icon name="plus" size={20} /> הוספת ילד
        </button>
      </section>

      {kids.length > 1 && (
        <section class="card stack">
          <h2 class="title" style={{ fontSize: '19px' }}>המכשיר הזה</h2>
          <div class="field">
            <label>מי משתמש עכשיו במכשיר?</label>
            <Chips label="ילד פעיל" options={kids.map((k) => k.id)} value={activeChild.value?.id ?? null} render={(id) => kids.find((k) => k.id === id)!.name} onChange={(id) => void setActiveChild(id)} />
          </div>
          <p class="hint">הילד שנבחר כאן מקבל את המכשיר. אחרי הנעילה הוא רואה את הלמידה, המשימות והחבר שלו.</p>
        </section>
      )}

      <section class="card stack" aria-disabled="true">
        <div class="row between">
          <h2 class="title" style={{ fontSize: '19px' }}>חיבור מכשירים</h2>
          <span class="pill">בקרוב</span>
        </div>
        <p class="small muted">בקרוב: לחבר את הטלפון שלך לטלפונים של הילדים, לראות את ההתקדמות של כולם במקום אחד ולהעניק פרסים מרחוק. החיבור מוצפן ופשוט, בסריקת קוד אחד.</p>
      </section>

      {parentPanels
        .all()
        .sort((a, b) => a.order - b.order)
        .map((p, i) => (
          <p.component key={i} />
        ))}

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
      {open?.kind === 'password' && <ChangePassword onClose={close} />}
      {open?.kind === 'wipe' && <Wipe onClose={close} />}
    </div>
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
