import { useEffect, useState } from 'preact/hooks';
import { activeChild, addChild, chooseCompanion, createFamily, family, finishOnboarding } from '@/app/state';
import { passwordProblem, MIN_PASSWORD_LENGTH } from '@/core/auth/password';
import { PasswordInput } from '@/ui/controls';
import { ChildForm } from './ChildForm';
import { PickCompanion } from './PickCompanion';
import { world } from '@/world/catalog';
import { Companion } from '@/companion/Companion';
import { fill, pickLine } from '@/i18n/text';
import { speak } from '@/core/audio/voice';
import { play } from '@/core/audio/sound';
import { go } from '@/app/router';
import { useFitSize } from '@/ui/useFitSize';

type Step = 'welcome' | 'password' | 'child' | 'handover' | 'pick' | 'meet';
const PARENT_STEPS: Step[] = ['welcome', 'password', 'child', 'handover'];

/** First run: the parent sets up (password, child), then hands the device to the child to pick a companion. */
export function Onboarding() {
  const [step, setStep] = useState<Step>(() => {
    if (!family.value) return 'welcome';
    const child = activeChild.value;
    if (!child) return 'child';
    if (!child.companionId) return 'handover';
    return 'meet';
  });

  if (step === 'welcome') return <Welcome onNext={() => setStep('password')} />;
  if (step === 'password') return <CreatePassword onDone={() => setStep('child')} />;
  if (step === 'child')
    return (
      <ParentFrame step={step} title="מי ילמד כאן?" subtitle="אפשר להוסיף עוד ילדים אחר כך באזור ההורים.">
        <ChildForm
          submitLabel="המשך"
          onSubmit={async (input) => {
            await addChild(input);
            setStep('handover');
          }}
        />
      </ParentFrame>
    );
  if (step === 'handover') return <Handover onNext={() => setStep('pick')} />;
  const child = activeChild.value!;
  if (step === 'pick')
    return (
      <PickCompanion
        child={child}
        onPicked={async (id) => {
          await chooseCompanion(child.id, id);
          setStep('meet');
        }}
      />
    );
  return (
    <Meet
      onDone={async () => {
        await finishOnboarding();
        go('/home', { replace: true });
      }}
    />
  );
}

function ParentFrame({ step, title, subtitle, children }: { step: Step; title: string; subtitle?: string; children: preact.ComponentChildren }) {
  const index = PARENT_STEPS.indexOf(step);
  return (
    <div class="ob">
      <div class="ob-steps" aria-label={`שלב ${index + 1} מתוך ${PARENT_STEPS.length}`}>
        {PARENT_STEPS.map((s, i) => (
          <span key={s} class={i <= index ? 'on' : ''} />
        ))}
      </div>
      <div class="stack" style={{ gap: '6px' }}>
        <p class="label">להורים</p>
        <h1 class="big-title">{title}</h1>
        {subtitle && <p class="hint">{subtitle}</p>}
      </div>
      {children}
    </div>
  );
}

function Welcome({ onNext }: { onNext: () => void }) {
  const starters = world.starters().slice(0, 3);
  return (
    <div class="ob">
      <div class="stack" style={{ flex: 1, justifyContent: 'center', gap: '18px' }}>
      <div class="ob-hero" aria-hidden="true">
        {starters.map((c, i) => (
          <div key={c.id} style={{ marginTop: i === 1 ? '0' : '36px' }}>
            <Companion creature={c} mood={i === 1 ? 'happy' : 'idle'} size={i === 1 ? 150 : 110} />
          </div>
        ))}
      </div>
      <div class="stack center" style={{ gap: '10px' }}>
        <h1 class="big-title" style={{ fontSize: '34px' }}>EduFlow</h1>
        <p style={{ fontSize: '19px', lineHeight: 1.45 }}>לומדים, מתאמנים ומשחקים עם חבר שגדל איתך.</p>
        <p class="hint">ההגדרה הראשונה היא להורים ולוקחת כשתי דקות.</p>
      </div>
      </div>
      <div class="ob-actions">
        <button
          class="btn block"
          onClick={() => {
            play('pop');
            onNext();
          }}
        >
          מתחילים
        </button>
      </div>
    </div>
  );
}

function CreatePassword({ onDone }: { onDone: () => void }) {
  const [pw, setPw] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    const problem = passwordProblem(pw, confirm);
    if (problem === 'short') return setError(`לפחות ${MIN_PASSWORD_LENGTH} תווים.`);
    if (problem === 'mismatch') return setError('הסיסמאות לא זהות.');
    setBusy(true);
    await createFamily(pw);
    onDone();
  };

  return (
    <ParentFrame step="password" title="סיסמת הורים" subtitle="הסיסמה שומרת על אזור ההורים: משימות, פרסים, דוחות והגדרות. הילד לא צריך אותה.">
      <div class="stack" style={{ gap: '14px' }}>
        <div class="field">
          <label for="pw1">סיסמה</label>
          <PasswordInput id="pw1" value={pw} onInput={(v) => { setPw(v); setError(''); }} autoFocus />
        </div>
        <div class="field">
          <label for="pw2">שוב, לאימות</label>
          <PasswordInput id="pw2" value={confirm} onInput={(v) => { setConfirm(v); setError(''); }} onEnter={submit} />
        </div>
        <p class="error" role="alert">{error}</p>
      </div>
      <div class="ob-actions">
        <button class="btn block" disabled={busy || !pw || !confirm} onClick={submit}>
          שמירה והמשך
        </button>
      </div>
    </ParentFrame>
  );
}

function Handover({ onNext }: { onNext: () => void }) {
  const child = activeChild.value!;
  return (
    <ParentFrame step="handover" title={`עכשיו תנו את המכשיר ל${child.name}`} subtitle="מכאן הכול מדבר אל הילד. אפשר לחזור לאזור ההורים בכל רגע מהכפתור 'הורים'.">
      <div class="ob-hero" aria-hidden="true">
        {world.starters().slice(3, 6).map((c) => (
          <Companion key={c.id} creature={c} mood="happy" size={100} />
        ))}
      </div>
      <div class="ob-actions">
        <button class="btn block" onClick={onNext}>
          {fill('אני {name}! בוא{g:|י} נתחיל', { name: child.name, addressing: child.addressing })}
        </button>
      </div>
    </ParentFrame>
  );
}

function Meet({ onDone }: { onDone: () => void }) {
  const child = activeChild.value!;
  const creature = world.creature(child.companionId) ?? world.starters()[0];
  const ctx = { name: child.name, addressing: child.addressing, me: creature.name, creature: creature.pronoun };
  const [line] = useState(() => fill(pickLine(creature.lines.pick), ctx));
  const [pokes, setPokes] = useState(0);
  const room = useFitSize<HTMLDivElement>({ heightShare: 1, widthShare: 0.62, min: 110, max: 300, reserve: 110 });

  useEffect(() => {
    void speak(line);
  }, []);

  return (
    <div class="ob fit">
      <div class="room" ref={room.ref}>
        <div class="room-floor" />
        <div class="room-window" />
        <div class="bubble" style={{ right: '20px' }}>{line}</div>
        <button
          class="room-pet"
          aria-label={`ללטף את ${creature.name}`}
          onClick={() => {
            play('pop');
            setPokes(pokes + 1);
          }}
        >
          <Companion creature={creature} mood="cheer" size={room.size} pokes={pokes} />
        </button>
      </div>
      <div class="stack center" style={{ gap: '6px' }}>
        <h1 class="big-title">{fill('{me} {c:הצטרף|הצטרפה}!', ctx)}</h1>
        <p class="muted">{fill('בכל יום שלומדים, {me} {c:גדל|גדלה} ודברים חדשים נפתחים.', ctx)}</p>
      </div>
      <div class="ob-actions" style={{ marginTop: 0 }}>
        <button class="btn block" onClick={onDone}>
          לבית שלנו
        </button>
      </div>
    </div>
  );
}
