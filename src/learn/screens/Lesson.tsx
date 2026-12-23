import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { activeChild } from '@/app/state';
import { go } from '@/app/router';
import { toggleSound } from '@/app/state';
import { world } from '@/world/catalog';
import { Companion } from '@/companion/Companion';
import type { Mood } from '@/companion/types';
import { fill, pickLine, type TextContext } from '@/i18n/text';
import { play, soundOn } from '@/core/audio/sound';
import { speak, stopSpeaking } from '@/core/audio/voice';
import { buzz } from '@/core/haptics';
import { Icon, CoinIcon, TicketIcon } from '@/ui/icons';
import { learnCatalog } from '../catalog';
import { generators } from '../generators/registry';
import { fillVars, hintsFor, type LearnSession, type Step } from '../engine/session';
import { figures } from '../figures';
import { MathText } from './MathText';
import { engineView, saveProgressNow, startMission } from '../service';
import { widgets, type WidgetStep } from '../widgets/registry';
import { Answers } from './Answers';
import { FitBox } from '@/ui/FitBox';
import { BoardSheet } from '../board/BoardSheet';
import { needsBoard, parseExercise, parseStep } from '../board/plan';
import { learnRules } from '../engine/rules';
import { useWide } from '@/ui/useWide';
import { Expression } from './Expression';

const PHASES: { id: string; label: string; match: Step['phase'][] }[] = [
  { id: 'learn', label: 'לומדים', match: ['learn', 'together'] },
  { id: 'train', label: 'מתאמנים', match: ['train', 'placement'] },
  { id: 'check', label: 'בודקים', match: ['check', 'review', 'passed'] }
];

/** The mission screen: one continuous, time-boxed run inside a topic. Never scrolls. */
export function Lesson({ path }: { path: string[] }) {
  const topicId = path[0] ?? '';
  const child = activeChild.value!;
  const creature = world.creature(child.companionId) ?? world.starters()[0];
  const ctx: TextContext = { name: child.name, addressing: child.addressing, me: creature.name, creature: creature.pronoun };
  const topic = learnCatalog.topic(topicId);

  const sessionRef = useRef<LearnSession | null>(null);
  const [step, setStep] = useState<Step | null>(null);
  const [picked, setPicked] = useState<string[]>([]);
  const [typed, setTyped] = useState('');
  const [learnStep, setLearnStep] = useState<WidgetStep>('intro');
  const [auto, setAuto] = useState(0);
  const [picture, setPicture] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [cheer, setCheer] = useState('');
  const shownAt = useRef(0);
  const [offer, setOffer] = useState(false);
  const [board, setBoard] = useState(false);
  const wide = useWide();

  useEffect(() => {
    if (!topic || !learnCatalog.skills(topicId).length) return;
    const s = startMission(topicId);
    sessionRef.current = s;
    setStep(s.start());
    const t = setInterval(() => setElapsed(s.elapsedMs), 1000);
    return () => {
      clearInterval(t);
      void stopSpeaking();
      if (s.step.phase !== 'done') {
        s.finish();
        void saveProgressNow();
      }
    };
  }, [topicId]);

  // A new question or Learn scene resets the per-question state and reads it aloud.
  const qKey = step ? `${step.phase}|${step.question?.key ?? ''}|${step.example ? JSON.stringify(step.example) : ''}|${step.skill.id}` : '';
  useEffect(() => {
    if (!step) return;
    setPicked([]);
    setTyped('');
    setLearnStep('intro');
    // A calm question (after fast misses) opens with the picture, to slow things down.
    setPicture(!!step.calm);
    setCheer('');
    setOffer(false);
    shownAt.current = Date.now();
    // Big numbers open the solving board by itself (numbers in learnRules.board).
    setBoard(!!step.question && boardAuto(step.question));
    if (step.question) void speak(fill(step.question.speech, ctx));
  }, [qKey]);

  // Practice: after a while with no answer, the companion offers to solve it together.
  const guided = !!step && (step.phase === 'together' || !!step.guided);
  useEffect(() => {
    if (!step || step.phase !== 'train' || step.resolved || step.guided || offer) return;
    if (step.result === 'wrong') {
      setOffer(true);
      return;
    }
    const t = setTimeout(() => setOffer(true), learnRules.helpBubble.idleMs);
    return () => clearTimeout(t);
  }, [qKey, step?.result, step?.resolved, step?.guided]);

  const exampleInfo = useMemo(() => {
    if (!step || step.phase !== 'learn' || !step.example) return null;
    return generators.require(step.skill.generator).example(step.skill, step.example);
  }, [qKey]);

  if (!topic) return <Missing />;
  if (!learnCatalog.skills(topicId).length) return <Missing soon />;
  if (!step) return null;
  const session = sessionRef.current!;
  const minutes = session.minutes;
  const progressPct = Math.min(100, (elapsed / (minutes * 60_000)) * 100);

  const update = (next: Step) => setStep({ ...next });

  const onAnswer = (value: string) => {
    if (!step.question || step.resolved || picked.includes(value)) return;
    const res = session.answer(value, Date.now() - shownAt.current);
    const right = value === step.question.answer;
    setPicked((p) => [...p, value]);
    if (right) {
      play('happy');
      void buzz();
      const line = fill(pickLine(creature.lines.cheer), ctx);
      setCheer(line);
      void speak(line);
    } else {
      play('soft');
      if (res.result === 'solution') void speak(fill(fillVars(hintsFor(step.skill, step.question)[3], step.question.vars), ctx));
      else if (res.mistake) void speak(fill(fillVars(res.mistake, step.question.vars), ctx));
    }
    update(res);
  };

  const onHint = () => {
    const res = session.hint();
    if (res.hintLevel === 2) setPicture(true);
    const text = hintsFor(step.skill, step.question)[res.hintLevel - 1];
    if (text && step.question) void speak(fill(fillVars(text, step.question.vars), ctx));
    play('pop');
    update(res);
  };

  const onNext = () => {
    play('tap');
    void stopSpeaking();
    update(session.next());
  };

  const onTogether = () => {
    play('pop');
    setOffer(false);
    setLearnStep('intro');
    setAuto(0);
    update(session.together());
  };

  /** Solving together: the companion reads the skill's lines with this question's numbers. */
  const onTogetherStep = (s: WidgetStep) => {
    setLearnStep(s);
    const line = togetherLine(step, s, ctx);
    if (line) void speak(line);
  };

  const onLearnStep = (s: WidgetStep) => {
    setLearnStep(s);
    const line = step.skill.learn.lines[s];
    if (line && exampleInfo) void speak(fill(fillVars(line, exampleInfo.vars), ctx));
  };

  const leave = () => {
    play('tap');
    go('/home');
  };

  if (step.phase === 'done') return <Done step={step} session={session} creature={creature} ctx={ctx} />;

  const say = guided && !step.resolved && !step.result ? togetherLine(step, learnStep, ctx) : mentorLine(step, ctx, learnStep, exampleInfo?.vars, cheer);
  const mood: Mood = step.phase === 'passed' ? 'cheer' : step.result === 'right' ? 'cheer' : step.result === 'wrong' || step.result === 'solution' ? 'comfort' : step.phase === 'learn' ? 'curious' : 'idle';
  const phaseId = PHASES.find((p) => p.match.includes(step.phase))?.id;
  const q = step.question;
  // A question may name its own picture (e.g. a rounding question inside a place-value skill).
  const Widget = widgets.get((step.phase !== 'learn' && q?.widget) || step.skill.learn.widget);
  const shownAnswer = q && (step.result === 'right' || step.result === 'solution') ? q.answer : undefined;

  // While solving together the answer box only comes after the picture's last step, so the board waits too.
  const canBoard = !!q && q.answerMode === 'pad' && !step.resolved && step.phase !== 'learn' && (!guided || learnStep === 'result') && /^\d+(\.\d+)?$/.test(q.answer);
  const boardBtn = canBoard ? (
    <button class="btn board-btn" onClick={() => { play('pop'); setBoard(true); }}>
      <Icon name="board" /> לוח פתרון
    </button>
  ) : null;
  let bottom: preact.JSX.Element | null = null;
  if (step.phase === 'intro') {
    bottom = (
      <button class="btn block" onClick={onNext}>
        {step.warmup?.resumed ? 'ממשיכים את החימום' : 'מתחילים את החימום'}
      </button>
    );
  } else if (step.phase === 'learn') {
    bottom =
      learnStep === 'result' ? (
        <button class="btn block" onClick={onNext}>
          {fill('עכשיו אני {g:מנסה|מנסה}', ctx)}
        </button>
      ) : (
        <button class="btn block secondary" onClick={() => setAuto((a) => a + 1)}>
          {fill('{g:תראה|תראי} לי את הצעד הבא', ctx)}
        </button>
      );
  } else if (guided && !step.resolved && learnStep !== 'result') {
    bottom = (
      <button class="btn block secondary" onClick={() => setAuto((a) => a + 1)}>
        {fill('{g:תראה|תראי} לי את הצעד הבא', ctx)}
      </button>
    );
  } else if (canBoard && step.phase !== 'train') {
    bottom = <div class="row lesson-help">{boardBtn}</div>;
  } else if (step.phase === 'passed') {
    bottom = (
      <button class="btn block" onClick={onNext}>
        ממשיכים
      </button>
    );
  } else if (step.resolved) {
    bottom = (
      <button class="btn block" onClick={onNext}>
        הלאה
      </button>
    );
  } else if (step.phase === 'train') {
    bottom = (
      <div class="row lesson-help">
        {boardBtn}
        <button class="btn block hint-btn" onClick={onHint}>
          <Icon name="bulb" /> {fill(step.hintLevel ? 'עוד רמז' : '{me}, רמז?', ctx)}
        </button>
        {step.hintLevel >= 2 && Widget && (
          <button class="icon-btn big" aria-label="לראות את הציור" onClick={() => setPicture(true)}>
            <Icon name="image" />
          </button>
        )}
      </div>
    );
  }

  return (
    <div class="lesson">
      <div class="lesson-top">
        <button class="icon-btn" aria-label="יציאה מהמשימה" onClick={leave}>
          <Icon name="close" />
        </button>
        <div class="lesson-bar" role="progressbar" aria-label="זמן המשימה" aria-valuenow={Math.round(progressPct)} aria-valuemin={0} aria-valuemax={100}>
          <div style={{ width: `${progressPct}%` }} />
        </div>
        <button class="icon-btn" aria-label={soundOn.value ? 'כיבוי צלילים' : 'הפעלת צלילים'} onClick={() => void toggleSound()}>
          <Icon name={soundOn.value ? 'soundOn' : 'soundOff'} />
        </button>
      </div>

      {step.warmup ? (
        <WarmupBanner w={step.warmup} subject={learnCatalog.subject(step.skill.subject)?.name ?? ''} intro={step.phase === 'intro'} />
      ) : (
        <div class="lesson-phases" aria-hidden="true">
          {PHASES.map((p) => (
            <span key={p.id} class={p.id === phaseId ? 'on' : ''}>
              {step.phase === 'review' && p.id === 'check' ? 'חזרה' : p.label}
            </span>
          ))}
        </div>
      )}

      <div class="lesson-mentor">
        <Companion creature={creature} mood={mood} size={wide ? 96 : 68} />
        <div class="bubble lesson-bubble" aria-live="polite">
          {say}
        </div>
      </div>

      <div class="lesson-card">
        {step.phase === 'intro' && step.warmup && (
          <div class="warmup-intro">
            <h2>{step.warmup.resumed ? 'ממשיכים מאיפה שעצרנו' : 'לפני שמתחילים: חימום'}</h2>
            <ul>
              <li>{fill(`שאלות קצרות מכל הנושאים ב${learnCatalog.subject(step.skill.subject)?.name ?? 'מקצוע'}, כדי שאדע מאיפה {g:אתה מתחיל|את מתחילה}.`, ctx)}</li>
              <li>עושים אותו רק פעם אחת. אין פה טעויות.</li>
              <li>{step.warmup.resumed ? `כבר ענית על ${step.warmup.done} מתוך ${step.warmup.total}.` : `${step.warmup.total} שאלות. אם יוצאים באמצע, ממשיכים מאותו מקום.`}</li>
            </ul>
          </div>
        )}

        {step.phase === 'learn' && exampleInfo && Widget && (
          <>
            {exampleInfo.prompt && <div class="lesson-sub">{fill(exampleInfo.prompt, ctx)}</div>}
            {exampleInfo.expr && <Expression expr={exampleInfo.expr} value={learnStep === 'result' ? String(exampleInfo.vars.ans) : undefined} />}
            <div class="lesson-widget-label">{Widget.label}</div>
            <div class="lesson-widget">
              <Widget.component key={qKey} vars={exampleInfo.vars} mode="learn" auto={auto} onStep={onLearnStep} />
            </div>
            {learnStep !== 'result' && step.skill.learn.lines.act && <div class="lesson-act">{fill(fillVars(step.skill.learn.lines.act, exampleInfo.vars), ctx)}</div>}
          </>
        )}

        {step.phase === 'passed' && (
          <div class="lesson-passed pop">
            <div class="chest" aria-hidden="true">
              <CoinIcon />
            </div>
            <div class="big-num" dir="ltr">+{step.coins}</div>
            <div class="title">{step.skill.name}</div>
          </div>
        )}

        {q && guided && Widget && (
          <>
            <div class="together-q">
              {q.prompt && !q.expr && <div class="lesson-prompt"><MathText text={keepNumbers(fill(q.prompt, ctx))} /></div>}
            {!q.expr && q.answerMode === 'pad' && <AnswerBox value={shownAnswer ?? (typed || undefined)} />}
              {q.expr && <Expression expr={q.expr} value={shownAnswer ?? (q.answerMode === 'pad' ? typed || undefined : undefined)} />}
              {q.expr && q.prompt && <div class="lesson-sub">{fill(q.prompt, ctx)}</div>}
            </div>
            <FitBox class="lesson-widget">
              <Widget.component key={`${qKey}|${step.resolved ? 'show' : 'together'}`} vars={q.vars} mode={step.resolved ? 'show' : 'together'} auto={auto} onStep={onTogetherStep} />
            </FitBox>
            {(learnStep === 'result' || step.resolved) && (
              <Answers q={q} picked={picked} resolved={step.resolved} result={step.result} typed={typed} setTyped={setTyped} onAnswer={onAnswer} />
            )}
          </>
        )}

        {q && !guided && step.phase !== 'learn' && step.phase !== 'passed' && (
          <>
            {step.round && (
              <div class="round-dots" dir="ltr" aria-label={`שאלה ${Math.min(step.round.done + 1, step.round.total)} מתוך ${step.round.total}`}>
                {Array.from({ length: step.round.total }, (_, i) => (
                  <span key={i} class={i < step.round!.done ? 'done' : i === step.round!.done ? 'now' : ''} />
                ))}
              </div>
            )}
            {q.figure && <QuestionFigure figure={q.figure} answer={shownAnswer} />}
            {q.prompt && !q.expr && <div class="lesson-prompt"><MathText text={keepNumbers(fill(q.prompt, ctx))} /></div>}
            {!q.expr && q.answerMode === 'pad' && <AnswerBox value={shownAnswer ?? (typed || undefined)} />}
            {q.expr && <Expression expr={q.expr} value={shownAnswer ?? (q.answerMode === 'pad' ? typed || undefined : undefined)} />}
            {q.expr && q.prompt && <div class="lesson-sub">{fill(q.prompt, ctx)}</div>}
            <Answers q={q} picked={picked} resolved={step.resolved} result={step.result} typed={typed} setTyped={setTyped} onAnswer={onAnswer} />
          </>
        )}

        {offer && step.phase === 'train' && !step.resolved && !step.guided && (
          <button class="help-bubble" onClick={onTogether}>
            {fill('רוצה שנפתור את זה יחד?', ctx)}
          </button>
        )}

        {engineView.value && (
          <div class="engine-line" dir="rtl">
            {step.why} · {step.skill.id}
          </div>
        )}
      </div>

      <div class="lesson-bottom">{bottom}</div>

      {board && q && canBoard && (
        <BoardSheet
          q={q}
          check={step.phase === 'train' || step.phase === 'together' ? 'each' : 'end'}
          f={(t) => fill(t, ctx)}
          onClose={() => setBoard(false)}
          onAnswer={(v) => setTyped(v)}
        />
      )}

      {picture && q && Widget && (
        <div class="sheet-backdrop" onClick={() => setPicture(false)}>
          <div class="sheet lesson-picture" role="dialog" aria-modal="true" aria-label={Widget.label}>
            <div class="row between">
              <h2 class="title">{Widget.label}</h2>
              <button class="link-btn" onClick={() => setPicture(false)}>
                סגירה
              </button>
            </div>
            <Widget.component vars={q.vars} mode="show" />
          </div>
        </div>
      )}
    </div>
  );
}

/** What the companion says while solving together: the skill's own lines with this question's numbers. */
function togetherLine(step: Step, at: WidgetStep, ctx: TextContext): string {
  const q = step.question;
  if (!q) return '';
  const lines = step.skill.learn.lines;
  const f = (t: string) => fill(fillVars(t, q.vars), ctx);
  const ok = (t?: string) => (t && !/\{\w+\}/.test(fillVars(t, q.vars)) ? f(t) : '');
  if (at === 'result') return f('עכשיו הצעד האחרון שלך: מה התשובה?');
  const first = step.phase === 'together' && step.tries === 0 ? 'פותרים יחד! ' : '';
  if (at === 'rest') return ok(lines.rest) || ok(lines.act) || f('יפה, ממשיכים. {g:גע|געי} בציור לצעד הבא.');
  if (at === 'act') return ok(lines.act) || f('יפה! עוד צעד.');
  return first + (ok(lines.act) || ok(lines.intro) || f('{g:גע|געי} בציור, צעד אחרי צעד.'));
}

/** The warm-up banner: stays on top for the whole warm-up, so it's clear this happens only once. */
function WarmupBanner({ w, subject, intro }: { w: NonNullable<Step['warmup']>; subject: string; intro: boolean }) {
  const at = intro ? w.done : Math.min(w.done + 1, w.total);
  const label = w.subject ? `חימום ב${subject} · פעם אחת בלבד` : 'חימום לנושא חדש · פעם אחת בלבד';
  return (
    <div class="warmup-banner" role="status">
      <span>
        {label} · {intro && !w.done ? `${w.total} שאלות` : `${at} מתוך ${w.total}`}
      </span>
      <div class="wb-bar">
        <div style={{ width: `${(w.done / w.total) * 100}%` }} />
      </div>
    </div>
  );
}

/** Opens the board by itself: big numbers in an exercise, or in a word problem's steps. */
function boardAuto(q: NonNullable<Step['question']>): boolean {
  if (q.answerMode !== 'pad') return false;
  const ex = parseExercise(q.expr);
  if (ex) return needsBoard(ex, learnRules.board);
  const steps = String(q.vars.stepList ?? '').split('|').map(parseStep);
  return steps.some((st) => !!st && needsBoard(st, learnRules.board));
}

/** Where a typed answer shows up when the question has no expression (word problems and the like). */
function AnswerBox({ value }: { value?: string }) {
  return (
    <div class="answer-line" dir="rtl">
      <span>התשובה:</span>
      <span class={`expr-box${value ? ' filled' : ''}`} dir="ltr">{value ?? ''}</span>
    </div>
  );
}

function QuestionFigure({ figure, answer }: { figure: { type: string }; answer?: string }) {
  const F = figures.get(figure.type);
  if (!F) return null;
  return (
    <div class="q-figure">
      <F figure={figure} answer={answer} />
    </div>
  );
}

/** Keeps a number on the same line as the word before it, so Hebrew sentences don't wrap oddly around digits. */
/** Keeps a number with its word ("3 apples"), but lets a list of numbers ("5, 12, 11, …") break across lines. */
const keepNumbers = (text: string) => text.replace(/([^,\s]) (\d)/g, '$1\u00a0$2').replace(/(\d) ([^,\d\s])/g, '$1\u00a0$2');

function mentorLine(step: Step, ctx: TextContext, learnStep: WidgetStep, exampleVars: Record<string, number | string> | undefined, cheer: string): string {
  const q = step.question;
  const v = q?.vars ?? exampleVars ?? {};
  const f = (t: string) => fill(fillVars(t, v), ctx);
  if (step.phase === 'learn') {
    const lines = step.skill.learn.lines;
    const order: WidgetStep[] = learnStep === 'result' ? ['result'] : learnStep === 'rest' ? ['rest', 'intro'] : ['intro'];
    for (const k of order) if (lines[k]) return f(lines[k]);
    return '';
  }
  if (step.phase === 'passed') return f('כל הכבוד, {name}! למדנו משהו חדש.');
  if (step.result === 'right') return cheer || f('יפה מאוד!');
  if (step.result === 'solution') return f(hintsFor(step.skill, q)[3]);
  if (step.phase === 'intro') return f(step.warmup?.resumed ? 'יופי שחזרת! נסיים את החימום ואז נתחיל ללמוד.' : 'היי {name}! קודם חימום קצר, פעם אחת בלבד.');
  if (step.phase === 'placement') {
    if (step.result === 'wrong') return f('תודה! ממשיכים לשאלה הבאה.');
    return f('זה חימום, פעם אחת בלבד. אין פה טעויות, רק {g:תענה|תעני} הכי טוב שאפשר.');
  }
  if (step.calm && !step.result) return f('רגע, בלי למהר. {g:קרא|קראי} את השאלה, {g:תסתכל|תסתכלי} בציור, ואז {g:ענה|עני}.');
  if (step.phase === 'train' && step.hintLevel > 0) return f(hintsFor(step.skill, q)[step.hintLevel - 1]);
  if (step.result === 'wrong') return step.mistake ? f(step.mistake) : f('כמעט! {g:נסה|נסי} עוד פעם.');
  if (step.phase === 'check') return f('עכשיו אני רק {c:מסתכל|מסתכלת}. {g:אתה יכול|את יכולה}!');
  if (step.phase === 'review') return f('חזרה קצרה על משהו שכבר למדנו.');
  return f('תורך! {g:נסה|נסי} בעצמך, אני פה אם צריך.');
}

function Done({ step, session, creature, ctx }: { step: Step; session: LearnSession; creature: ReturnType<typeof world.starters>[number]; ctx: TextContext }) {
  const s = session.summary;
  useEffect(() => {
    play('unlock');
    void speak(fill('סיימנו את המשימה! כל הכבוד, {name}.', ctx));
  }, []);
  return (
    <div class="lesson lesson-done">
      <div class="lesson-done-pet">
        <Companion creature={creature} mood="cheer" size={150} />
      </div>
      <h1 class="big-title center">{fill('סיימנו! כל הכבוד, {name}', ctx)}</h1>
      <div class="done-stats">
        <div class="card center">
          <div class="big-num">{s.answers}</div>
          <div class="small muted">שאלות</div>
        </div>
        <div class="card center">
          <div class="big-num row" style={{ justifyContent: 'center', gap: '6px' }}>
            <CoinIcon /> {s.coins}
          </div>
          <div class="small muted">מטבעות</div>
        </div>
        {s.tickets > 0 && (
          <div class="card center">
            <div class="big-num row" style={{ justifyContent: 'center', gap: '6px' }}>
              <TicketIcon /> {s.tickets}
            </div>
            <div class="small muted">כרטיס למשחקים</div>
          </div>
        )}
      </div>
      <div class="lesson-bottom">
        <button class="btn block" onClick={() => go('/home')}>
          חזרה הביתה
        </button>
      </div>
      <span hidden>{step.why}</span>
    </div>
  );
}

function Missing({ soon }: { soon?: boolean }) {
  return (
    <div class="lesson lesson-done">
      <h1 class="big-title center">{soon ? 'הנושא הזה בדרך' : 'לא מצאנו את הנושא'}</h1>
      <div class="lesson-bottom">
        <button class="btn block" onClick={() => go('/map')}>
          למפת הנושאים
        </button>
      </div>
    </div>
  );
}
