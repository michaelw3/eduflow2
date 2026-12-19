import '@/world/catalog';
import '@/learn/catalog';
import '@/learn/generators';
import '@/tasks/catalog';
import { loadPacks } from '@/core/packs/packs';
import { bundledPackFiles } from '@/core/packs/bundled';
import { LearnSession, type Step } from '@/learn/engine/session';
import { emptyProgress, type Progress } from '@/learn/engine/progress';
import { successChance } from '@/learn/engine/model';
import { learnRules as R } from '@/learn/engine/rules';
import { seeded } from '@/learn/generators/random';

loadPacks(bundledPackFiles);

export interface SimChild {
  /** True ability per topic on the grade scale. */
  ability: number;
  grade: number;
  secondsPerAnswer?: number;
}

export interface SimLog {
  steps: Step[];
  asked: { skill: string; grade: number; key: string; phase: string; t: number; correct?: boolean }[];
  levels: number[];
}

/** Runs one mission with a simulated child whose chance of a right answer follows their true ability. */
export function simulateMission(child: SimChild, progress: Progress, opts: { topic?: string; minutes?: number; seed?: number; clock: { t: number } }): SimLog {
  const rand = seeded(opts.seed ?? 1);
  const childRand = seeded((opts.seed ?? 1) * 7919);
  const clock = opts.clock;
  const s = new LearnSession({ progress, topicId: opts.topic ?? 'addsub', grade: child.grade, minutes: opts.minutes ?? 6, now: () => clock.t, rand });
  const log: SimLog = { steps: [], asked: [], levels: [] };
  let step = s.start();
  for (let guard = 0; guard < 2000 && step.phase !== 'done'; guard++) {
    log.steps.push(step);
    if (step.question && !step.resolved) {
      const q = step.question;
      log.asked.push({ skill: step.skill.id, grade: step.skill.grade, key: q.key, phase: step.phase, t: clock.t });
      const p = successChance(child.ability, step.skill.grade, R.guess[q.answerMode] ?? 0);
      const right = childRand() < p;
      clock.t += (child.secondsPerAnswer ?? 10) * 1000;
      const wrong = q.options?.find((o) => o !== q.answer) ?? (q.answerMode === 'yesno' ? (q.answer === 'yes' ? 'no' : 'yes') : q.answerMode === 'compare' ? (q.answer === '<' ? '>' : '<') : String(Number(q.answer) + 1));
      step = s.answer(right ? q.answer : wrong, 5000);
      log.asked[log.asked.length - 1].correct = right;
      log.levels.push(s.topic.level);
      if (!step.resolved) {
        // Second try: a bit more likely to be right after the feedback.
        step = s.answer(childRand() < Math.min(0.95, p + 0.2) ? q.answer : wrong);
      }
    } else {
      clock.t += 20_000; // Learn scenes and the "passed" moment take time too.
    }
    step = s.next();
  }
  return log;
}

/** A new child whose math warm-up is already behind them (so a topic starts with its own short placement). */
export const freshProgress = (id = 'sim') => ({ ...emptyProgress(id), warmups: { math: { order: [], asked: 0, done: true } } });
/** A brand-new child: the subject warm-up still to come. */
export const newChildProgress = (id = 'sim') => emptyProgress(id);
