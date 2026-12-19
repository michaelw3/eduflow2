import { learnCatalog as C } from '../catalog';
import { generators } from '../generators/registry';
import { weightedPick } from '../generators/random';
import type { Question, Skill } from '../types';
import { targetDifficulty, updateLevel } from './model';
import { easierSkill, levelBounds, pickSkill, skillNear, skillState, topicAccess, topicState } from './planner';
import { DAY, markSeen, seenRecently, type Progress, type WarmupState } from './progress';
import { learnRules as R } from './rules';

export type Phase = 'intro' | 'placement' | 'learn' | 'together' | 'train' | 'check' | 'review' | 'passed' | 'done';

export interface Step {
  phase: Phase;
  skill: Skill;
  question?: Question;
  /** Learn: the worked example for this round. */
  example?: Record<string, number>;
  /** Wrong answers given on the current question. */
  tries: number;
  /** 0 = no hint yet, 1-4 = hint steps shown. */
  hintLevel: number;
  /** The current question is finished (answered right, or the solution was shown). */
  resolved: boolean;
  result?: 'right' | 'wrong' | 'solution';
  /** A targeted hint for the mistake just made. */
  mistake?: string;
  /** Check / review progress. */
  round?: { done: number; total: number; right: number };
  /** Coins earned when a skill was just passed. */
  coins?: number;
  /** Warm-up progress: questions done and in all (shown in the warm-up banner). */
  warmup?: { done: number; total: number; resumed: boolean; subject: boolean };
  /** Practice question turned into a solve-together one (the child accepted the companion's offer). */
  guided?: boolean;
  /** The child seems to be guessing: the companion slows down and the picture hint is open. */
  calm?: boolean;
  /** Plain-language reason for the engine view. */
  why: string;
}

export interface EngineEvent {
  type: string;
  data: Record<string, unknown>;
}

export interface SessionOptions {
  progress: Progress;
  topicId: string;
  grade: number;
  minutes: number;
  now: () => number;
  rand: () => number;
  onEvent?: (e: EngineEvent) => void;
}

export interface Summary {
  answers: number;
  firstTryRight: number;
  coins: number;
  tickets: number;
  skillsPassed: string[];
  minutes: number;
}

/**
 * One mission: a time-boxed, continuous run inside a topic.
 * Placement (first time only) -> for each skill: Learn -> Train -> Check -> next skill, until time is up.
 * Pure logic: the screen calls answer(), hint() and next(); storage is the caller's job.
 */
export class LearnSession {
  step!: Step;
  readonly startedAt: number;
  private o: SessionOptions;
  private streak = 0;
  private trainItems = 0;
  private relearned = false;
  private roundHelped = false;
  private missesInARow = 0;
  private placementItems = 0;
  private fastMisses = 0;
  private togetherItems = 0;
  private calmNext = false;
  private stats: Summary = { answers: 0, firstTryRight: 0, coins: 0, tickets: 0, skillsPassed: [], minutes: 0 };

  constructor(o: SessionOptions) {
    this.o = o;
    this.startedAt = o.now();
  }

  get progress() {
    return this.o.progress;
  }
  get topic() {
    return topicState(this.o.progress, this.o.topicId, this.o.grade);
  }
  get elapsedMs() {
    return this.o.now() - this.startedAt;
  }
  get minutes() {
    return this.o.minutes;
  }
  get timeUp() {
    return this.elapsedMs >= this.o.minutes * 60_000;
  }
  get summary(): Summary {
    return { ...this.stats, minutes: Math.round(this.elapsedMs / 60_000) };
  }

  start(): Step {
    const t = this.topic;
    t.lastPlayed = this.o.now();
    const w = this.warmup();
    if (w && !w.done) return this.intro(w);
    if (!t.placed) {
      const skill = skillNear(this.o.topicId, t.level);
      if (!skill) throw new Error(`topic ${this.o.topicId} has no skills`);
      this.ask('placement', skill, `בדיקת פתיחה לנושא חדש: מתחילים ברמת הכיתה (${t.level.toFixed(1)})`);
      this.step.warmup = { done: 0, total: R.placement.maxItems, resumed: false, subject: false };
      return this.step;
    }
    return this.chooseRound();
  }

  /** The child answers the current question. Only the first answer counts for the level. */
  answer(value: string, ms = 0): Step {
    const s = this.step;
    const q = s.question;
    if (!q || s.resolved || s.phase === 'learn' || s.phase === 'passed' || s.phase === 'done') return s;
    const correct = isRight(q, value);
    const first = s.tries === 0;
    const unaided = first && s.hintLevel === 0 && s.phase !== 'together' && !s.guided;

    if (first) {
      this.stats.answers++;
      const st = skillState(this.o.progress, s.skill.id);
      st.attempts++;
      st.lastSeen = this.o.now();
      if (correct) {
        st.firstRight++;
        this.stats.firstTryRight++;
      }
      // The level that moves is the one of the question's own topic (the warm-up spans topics).
      const t = topicState(this.o.progress, s.skill.topic, this.o.grade);
      if (unaided) Object.assign(t, updateLevel(t, s.skill.grade, correct, R.guess[q.answerMode] ?? 0, levelBounds(s.skill.topic)));
      const guess = !correct && q.answerMode !== 'pad' && ms > 0 && ms < R.guessing.fastMs;
      if (guess) {
        t.guesses = (t.guesses ?? 0) + 1;
        this.fastMisses++;
        if (this.fastMisses >= R.guessing.inARow && s.phase !== 'placement') {
          this.calmNext = true;
          this.fastMisses = 0;
        }
      } else if (correct || q.answerMode === 'pad') this.fastMisses = 0;
      this.emit('learn.answer', { skill: s.skill.id, key: q.key, kind: q.kind, phase: s.phase, correct, unaided, ms, guess, level: +t.level.toFixed(2) });
    }

    if (correct) {
      if (first) this.missesInARow = 0;
      if (s.phase === 'train') this.streak = unaided ? this.streak + (R.guessing.gateWeight[q.answerMode] ?? 1) : 0;
      if ((s.phase === 'check' || s.phase === 'review') && s.round && first) s.round.right++;
      return this.resolve('right');
    }

    if (first) {
      this.missesInARow++;
      if (s.phase === 'train') this.streak = 0;
    }
    s.tries++;
    const mistakeId = q.mistakeOf[value];
    s.mistake = mistakeId && s.skill.mistakes[mistakeId] ? s.skill.mistakes[mistakeId] : undefined;
    // Placement never lingers on a question. Options questions get one tap only (no second guess);
    // typed answers get a second try before the solution.
    if (s.phase === 'placement') return this.resolve('wrong');
    if (q.answerMode !== 'pad' || s.tries >= R.missesToSolution) {
      if (s.phase === 'train') this.streak = 0;
      return this.resolve('solution');
    }
    this.step = { ...s, result: 'wrong' };
    return this.step;
  }

  /** The child accepts "let's solve it together" on a practice question: it becomes a guided one (counts as help). */
  together(): Step {
    const s = this.step;
    if (s.phase !== 'train' || !s.question || s.resolved || s.guided) return s;
    this.roundHelped = true;
    this.streak = 0;
    this.step = { ...s, guided: true, hintLevel: Math.max(1, s.hintLevel) };
    this.emit('learn.together', { skill: s.skill.id, key: s.question.key });
    return this.step;
  }

  /** Next hint step (Train only). The fourth step shows the full solution. */
  hint(): Step {
    const s = this.step;
    if (s.phase !== 'train' || !s.question || s.resolved) return s;
    this.roundHelped = true;
    const hintLevel = Math.min(4, s.hintLevel + 1);
    this.step = { ...s, hintLevel };
    if (hintLevel === 4) {
      this.streak = 0;
      return this.resolve('solution');
    }
    return this.step;
  }

  /** Moves on: after a finished question, a Learn scene or a "skill passed" moment. */
  next(): Step {
    const s = this.step;
    if (s.phase === 'done') return s;
    if (s.question && !s.resolved) return s;
    // The warm-up is finished even past mission time, so it never has to start over.
    if (this.timeUp && s.phase !== 'intro' && s.phase !== 'placement') return this.finish();

    switch (s.phase) {
      case 'intro':
        return this.askWarmup();
      case 'placement': {
        const w = this.warmup();
        if (w && !w.done) {
          w.asked++;
          if (w.asked < w.order.length) return this.askWarmup();
          return this.endWarmup(w);
        }
        this.placementItems++;
        const t = this.topic;
        if (this.placementItems >= R.placement.maxItems || t.sd <= R.placement.stopSd) {
          t.placed = true;
          this.emit('learn.placed', { topic: this.o.topicId, level: +t.level.toFixed(2) });
          return this.chooseRound();
        }
        const skill = skillNear(this.o.topicId, t.level, s.skill.id)!;
        this.ask('placement', skill, `בדיקת פתיחה ${this.placementItems + 1}/${R.placement.maxItems}: רמה ${t.level.toFixed(1)} ± ${t.sd.toFixed(1)}`);
        this.step.warmup = { done: this.placementItems, total: R.placement.maxItems, resumed: false, subject: false };
        return this.step;
      }
      case 'learn':
        this.togetherItems = 0;
        return this.ask('together', s.skill, `אחרי ההדגמה: פותרים יחד 1/${R.together.count}`);
      case 'together':
        this.togetherItems++;
        if (this.togetherItems < R.together.count) return this.ask('together', s.skill, `פותרים יחד ${this.togetherItems + 1}/${R.together.count}`);
        return this.ask('train', s.skill, 'אחרי שפתרנו יחד: מתאמנים לבד, עם רמזים אם צריך');
      case 'train': {
        this.trainItems++;
        if (this.streak >= R.gate.inARow) return this.startRound('check', s.skill);
        const t = this.topic;
        if (this.missesInARow >= R.frustration.missesInARow && t.level < s.skill.grade - 0.25) {
          this.missesInARow = 0;
          return this.chooseRound(s.skill.id, true, 'קשה מדי כרגע: חוזרים לבסיס עם הדגמה');
        }
        if (this.trainItems === R.gate.relearnAfter && !this.relearned) {
          this.relearned = true;
          return this.learn(s.skill, `${R.gate.relearnAfter} ניסיונות בלי 2 ברצף: דוגמה חדשה`);
        }
        if (this.trainItems >= R.gate.relearnAfter + R.gate.endAfter) {
          const easier = easierSkill(s.skill);
          return easier ? this.ask('train', easier, 'מסיימים בהצלחה: שאלה קלה יותר') : this.chooseRound(s.skill.id);
        }
        return this.ask('train', s.skill, `מתאמנים: ${this.streak}/${R.gate.inARow} ברצף`);
      }
      case 'check':
      case 'review': {
        const r = s.round!;
        if (r.done < r.total) return this.ask(s.phase, s.skill, `${s.phase === 'check' ? 'בודקים' : 'חזרה'} ${r.done + 1}/${r.total}`, r);
        const st = skillState(this.o.progress, s.skill.id);
        const now = this.o.now();
        if (s.phase === 'review') {
          if (r.right === r.total) {
            st.reviewStep = Math.min(st.reviewStep + 1, R.reviewDays.length);
            st.nextReview = st.reviewStep < R.reviewDays.length ? now + R.reviewDays[st.reviewStep] * DAY : undefined;
            this.emit('learn.reviewPassed', { skill: s.skill.id });
            return this.chooseRound(s.skill.id);
          }
          st.passed = false;
          st.reviewStep = 0;
          st.nextReview = undefined;
          this.emit('learn.reviewFailed', { skill: s.skill.id });
          return this.learn(s.skill, 'החזרה לא הצליחה: מרעננים את המיומנות');
        }
        if (r.right / r.total >= R.check.passShare) {
          st.passed = true;
          st.passedAt = now;
          st.reviewStep = 0;
          st.nextReview = now + R.reviewDays[0] * DAY;
          const coins = this.roundHelped ? R.rewards.passHelped : R.rewards.passAlone;
          this.stats.coins += coins;
          this.stats.skillsPassed.push(s.skill.id);
          this.emit('learn.skillPassed', { skill: s.skill.id, right: r.right, total: r.total, helped: this.roundHelped });
          this.emit('reward.granted', { coins, tickets: 0, reason: 'skillPassed', skill: s.skill.id });
          this.step = { phase: 'passed', skill: s.skill, tries: 0, hintLevel: 0, resolved: true, coins, round: r, why: `עבר ${r.right}/${r.total}: +${coins} מטבעות` };
          return this.step;
        }
        this.resetRound();
        return this.ask('train', s.skill, `בדיקה ${r.right}/${r.total}: חוזרים להתאמן`);
      }
      case 'passed':
        return this.chooseRound(s.skill.id);
    }
  }

  /** Ends the mission (also called when the child leaves early). */
  finish(): Step {
    if (this.step?.phase === 'done') return this.step;
    if (this.stats.answers >= R.rewards.minAnswersForTicket && this.timeUp) {
      this.stats.tickets += R.rewards.missionTicket;
      this.emit('reward.granted', { coins: 0, tickets: R.rewards.missionTicket, reason: 'missionDone' });
    }
    this.emit('learn.missionDone', { topic: this.o.topicId, ...this.summary, complete: this.timeUp });
    this.step = { ...this.step, phase: 'done', question: undefined, resolved: true, why: 'המשימה הסתיימה' };
    return this.step;
  }

  // ----- internals -----

  /** The subject's warm-up, created the first time (over the topics open for this child). */
  private warmup(): WarmupState | null {
    const subject = C.topic(this.o.topicId)?.subject;
    if (!subject) return null;
    const all = (this.o.progress.warmups ??= {});
    if (all[subject]) return all[subject];
    const topics = C.topics(subject)
      .filter((t) => topicAccess(t, this.o.grade, this.o.progress).state === 'open' && !this.o.progress.topics[t.id]?.placed)
      .map((t) => t.id);
    if (!topics.length) return (all[subject] = { order: [], asked: 0, done: true });
    const W = R.warmup;
    const total = Math.min(W.maxItems, Math.max(W.minItems, topics.length * W.perTopic));
    const order: string[] = [];
    for (let i = 0; order.length < total; i++) order.push(topics[i % topics.length]);
    return (all[subject] = { order, asked: 0, done: false });
  }

  private intro(w: WarmupState): Step {
    const skill = skillNear(w.order[w.asked], topicState(this.o.progress, w.order[w.asked], this.o.grade).level)!;
    this.step = { phase: 'intro', skill, tries: 0, hintLevel: 0, resolved: true, warmup: { done: w.asked, total: w.order.length, resumed: w.asked > 0, subject: true }, why: 'חימום: פעם אחת לכל מקצוע' };
    return this.step;
  }

  private askWarmup(): Step {
    const w = this.warmup()!;
    const topicId = w.order[w.asked];
    const t = topicState(this.o.progress, topicId, this.o.grade);
    const prev = this.step?.skill.id;
    const skill = skillNear(topicId, t.level, prev)!;
    this.ask('placement', skill, `חימום ${w.asked + 1}/${w.order.length}: ${C.topic(topicId)?.name ?? topicId} · רמה ${t.level.toFixed(1)} ± ${t.sd.toFixed(1)}`);
    this.step.warmup = { done: w.asked, total: w.order.length, resumed: false, subject: true };
    return this.step;
  }

  private endWarmup(w: WarmupState): Step {
    w.done = true;
    for (const id of new Set(w.order)) {
      const t = topicState(this.o.progress, id, this.o.grade);
      t.placed = true;
      this.emit('learn.placed', { topic: id, level: +t.level.toFixed(2) });
    }
    this.emit('learn.warmupDone', { subject: C.topic(this.o.topicId)?.subject, topics: [...new Set(w.order)] });
    if (!this.topic.placed) return this.start();
    return this.chooseRound();
  }

  private emit(type: string, data: Record<string, unknown>) {
    this.o.onEvent?.({ type, data });
  }

  private resetRound() {
    this.streak = 0;
    this.trainItems = 0;
    this.relearned = false;
    this.missesInARow = 0;
  }

  private resolve(result: 'right' | 'wrong' | 'solution'): Step {
    const s = this.step;
    const round = s.round && (s.phase === 'check' || s.phase === 'review') ? { ...s.round, done: s.round.done + 1 } : s.round;
    this.step = { ...s, resolved: true, result, round };
    return this.step;
  }

  private chooseRound(avoid?: string, forceLearn = false, why?: string): Step {
    const t = this.topic;
    const pick = pickSkill(this.o.progress, this.o.topicId, this.o.grade, this.o.now(), this.o.rand, avoid);
    if (!pick) return this.finish();
    this.resetRound();
    this.roundHelped = false;
    const reason = why ?? `רמה ${t.level.toFixed(1)} ± ${t.sd.toFixed(1)} · יעד ${targetDifficulty(t.level).toFixed(1)} · ${pick.skill.name} (${pick.skill.grade})`;
    if (pick.review) return this.startRound('review', pick.skill, `חזרה מרווחת: ${pick.skill.name}`);
    const st = skillState(this.o.progress, pick.skill.id);
    const needsLearn = forceLearn || (st.attempts === 0 && t.level < pick.skill.grade + R.ability.skipLearnMargin);
    return needsLearn ? this.learn(pick.skill, reason) : this.ask('train', pick.skill, `${reason} · בלי הדגמה (כבר מוכר)`);
  }

  private learn(skill: Skill, why: string): Step {
    const st = skillState(this.o.progress, skill.id);
    const example = skill.learn.examples[st.learnCount % skill.learn.examples.length];
    st.learnCount++;
    this.emit('learn.scene', { skill: skill.id, example });
    this.step = { phase: 'learn', skill, example, tries: 0, hintLevel: 0, resolved: true, why };
    return this.step;
  }

  private startRound(phase: 'check' | 'review', skill: Skill, why?: string): Step {
    const total = phase === 'check' ? R.check.count : R.reviewItems;
    return this.ask(phase, skill, why ?? `${phase === 'check' ? 'בודקים' : 'חזרה'} 1/${total}`, { done: 0, total, right: 0 });
  }

  private ask(phase: Phase, skill: Skill, why: string, round?: Step['round']): Step {
    const question = this.makeQuestion(skill, phase);
    if (!question) return this.finish();
    markSeen(this.o.progress, skill.id, question.key, question.numbersKey, this.o.now());
    // After a run of fast misses the next question starts calm: the picture hint is open (counts as help).
    const calm = this.calmNext && phase === 'train';
    if (calm) {
      this.calmNext = false;
      this.roundHelped = true;
    }
    this.step = { phase, skill, question, tries: 0, hintLevel: calm ? 1 : 0, resolved: false, round, calm, why: calm ? `נראה כמו ניחושים: מאטים ופותחים תמונה · ${why}` : why };
    return this.step;
  }

  private makeQuestion(skill: Skill, phase: Phase): Question | null {
    const gen = generators.require(skill.generator);
    const p = this.o.progress;
    const now = this.o.now();
    const recent = p.recent[skill.id] ?? [];
    const ctx = { rand: this.o.rand, seen: (k: string) => seenRecently(p, k, now), nearSeen: (n: string) => recent.includes(n) };
    // Placement and Check use the clearest kinds (no yes/no guessing) when the skill has them.
    let kinds = { ...skill.kinds };
    if (phase === 'placement' || phase === 'check' || phase === 'review') {
      const strict = Object.fromEntries(Object.entries(kinds).filter(([k]) => k !== 'truefalse' && k !== 'compare'));
      if (Object.keys(strict).length) kinds = strict;
    }
    for (let i = 0; i < 6; i++) {
      const kind = weightedPick(kinds, this.o.rand);
      const q = gen.make(skill, kind, ctx);
      if (q) return q;
      delete kinds[kind];
      if (!Object.keys(kinds).length) break;
    }
    return null;
  }
}

/** The four hints for a question: its kind's own when the skill has them, otherwise the skill's. */
/** Typed numbers count by value ("2.50" and ".5" are fine); everything else must match exactly. */
export function isRight(q: Question, value: string): boolean {
  if (value === q.answer) return true;
  if (q.answerMode !== 'pad') return false;
  const num = /^\d*\.?\d+$|^\d+\.$/;
  return num.test(value) && num.test(q.answer) && Math.abs(Number(value) - Number(q.answer)) < 1e-9;
}

export function hintsFor(skill: Skill, q?: Question): [string, string, string, string] {
  return (q && skill.hintsByKind[q.kind]) || skill.hints;
}

/** Fills a hint or line template with the question's values. */
export function fillVars(text: string, vars: Record<string, number | string>): string {
  return text.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m));
}

export { C as catalog };
