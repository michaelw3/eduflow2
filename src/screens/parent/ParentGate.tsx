import { useState } from 'preact/hooks';
import { changeParentPassword, checkParentPassword, parentUnlocked } from '@/app/state';
import { PasswordInput } from '@/ui/controls';
import { Icon } from '@/ui/icons';
import { makeGrownUpQuestion, passwordProblem, MIN_PASSWORD_LENGTH } from '@/core/auth/password';

export function ParentGate() {
  const [pw, setPw] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [forgot, setForgot] = useState(false);

  if (forgot) return <ForgotPassword onBack={() => setForgot(false)} />;

  const submit = async () => {
    setBusy(true);
    const ok = await checkParentPassword(pw);
    setBusy(false);
    if (ok) parentUnlocked.value = true;
    else {
      setError('הסיסמה לא נכונה.');
      setPw('');
    }
  };

  return (
    <div class="card stack" style={{ maxWidth: '480px', width: '100%', alignSelf: 'center', gap: '16px', padding: '24px' }}>
      <div class="row" style={{ gap: '12px' }}>
        <div class="icon-btn" style={{ background: 'var(--primary-soft)', color: 'var(--primary-ink)' }}>
          <Icon name="lock" />
        </div>
        <div>
          <h1 class="title">אזור ההורים</h1>
          <p class="hint">משימות, פרסים, דוחות והגדרות.</p>
        </div>
      </div>
      <div class="field">
        <label for="gate-pw">סיסמת הורים</label>
        <PasswordInput id="gate-pw" value={pw} autoFocus onInput={(v) => { setPw(v); setError(''); }} onEnter={submit} />
      </div>
      <p class="error" role="alert">{error}</p>
      <button class="btn block" disabled={!pw || busy} onClick={submit}>
        כניסה
      </button>
      <button class="link-btn" onClick={() => setForgot(true)}>
        שכחתי את הסיסמה
      </button>
    </div>
  );
}

function ForgotPassword({ onBack }: { onBack: () => void }) {
  const [q, setQ] = useState(() => makeGrownUpQuestion());
  const [answer, setAnswer] = useState('');
  const [solved, setSolved] = useState(false);
  const [pw, setPw] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');

  const check = () => {
    if (Number(answer) === q.answer) {
      setSolved(true);
      setError('');
    } else {
      setError('לא נכון. הנה תרגיל אחר.');
      setQ(makeGrownUpQuestion());
      setAnswer('');
    }
  };

  const save = async () => {
    const problem = passwordProblem(pw, confirm);
    if (problem === 'short') return setError(`לפחות ${MIN_PASSWORD_LENGTH} תווים.`);
    if (problem === 'mismatch') return setError('הסיסמאות לא זהות.');
    await changeParentPassword(pw);
    parentUnlocked.value = true;
  };

  return (
    <div class="card stack" style={{ maxWidth: '480px', width: '100%', alignSelf: 'center', gap: '16px', padding: '24px' }}>
      <h1 class="title">איפוס סיסמת הורים</h1>
      {!solved ? (
        <>
          <p class="hint">כדי לוודא שזה מבוגר, פתרו את התרגיל:</p>
          <div class="big-title center" dir="ltr">{q.text} = ?</div>
          <input class="input" inputMode="numeric" dir="ltr" value={answer} onInput={(e) => setAnswer((e.target as HTMLInputElement).value)} onKeyDown={(e) => e.key === 'Enter' && check()} aria-label="תשובה" />
          <p class="error" role="alert">{error}</p>
          <button class="btn block" disabled={!answer} onClick={check}>
            בדיקה
          </button>
        </>
      ) : (
        <>
          <div class="field">
            <label for="new-pw">סיסמה חדשה</label>
            <PasswordInput id="new-pw" value={pw} onInput={setPw} autoFocus />
          </div>
          <div class="field">
            <label for="new-pw2">שוב, לאימות</label>
            <PasswordInput id="new-pw2" value={confirm} onInput={setConfirm} onEnter={save} />
          </div>
          <p class="error" role="alert">{error}</p>
          <button class="btn block" disabled={!pw || !confirm} onClick={save}>
            שמירה
          </button>
        </>
      )}
      <button class="link-btn" onClick={onBack}>
        חזרה
      </button>
    </div>
  );
}
