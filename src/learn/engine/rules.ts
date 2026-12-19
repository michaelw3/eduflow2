/**
 * Every number the learning engine uses, in one place (Mike's approved rules).
 * Change a number here, never inside the engine code.
 */
export const learnRules = {
  /** Aim for about 80% success. */
  targetSuccess: 0.8,
  /** How sharply success drops per grade of difficulty above the child's level. */
  slope: 3,
  ability: {
    /** Smallest step size; the step grows with uncertainty. */
    baseStep: 0.18,
    sdStep: 0.55,
    sdMin: 0.3,
    sdShrink: 0.85,
    /** Uncertainty when a topic is new. */
    startSd: 1.2,
    /** A skill this far below the child's level counts as already known. */
    knownMargin: 1.0,
    /** Skip Learn when the child is already this far above the skill. */
    skipLearnMargin: 0.5
  },
  /**
   * Warm-up: once per subject, round-robin over the subject's open topics, `perTopic` questions each
   * (between minItems and maxItems in all). A topic that opens later gets its own short warm-up.
   */
  warmup: { perTopic: 2, minItems: 6, maxItems: 18 },
  placement: { maxItems: 6, stopSd: 0.5 },
  /**
   * Guessing: in an options question only the first tap counts and a miss shows the solution.
   * A wrong first answer faster than fastMs counts as a likely guess; after `inARow` of them the
   * companion slows down and opens the picture hint. Yes/no and < = > count as half a step at the gate. Parents see a
   * "guessing" sign on a topic with at least parentMin guesses making up parentShare of its answers.
   */
  guessing: { fastMs: 1500, inARow: 2, parentMin: 3, parentShare: 0.15, gateWeight: { yesno: 0.5, compare: 0.5 } as Record<string, number> },
  /** Practice gate: 2 right in a row first time without help -> Check; 6 tries -> new Learn example; 4 more -> end on a win. */
  gate: { inARow: 2, relearnAfter: 6, endAfter: 4 },
  check: { count: 4, passShare: 0.75 },
  /** After the demo: this many questions solved together (step by step, counts as help) before practice. */
  together: { count: 2 },
  /**
   * Solving board: every typed-number question has a button for it. It opens by itself when a number
   * has at least minDigits digits (+ and −), or the two factors have mulMinDigits digits together (×).
   */
  board: { minDigits: 3, mulMinDigits: 3 },
  /** In practice the companion offers "let's solve it together" after this long without an answer. */
  helpBubble: { idleMs: 15000 },
  /** Wrong answers on one question before the mentor shows the solution. */
  missesToSolution: 2,
  /** Spaced review of passed skills, in days. */
  reviewDays: [1, 3, 7, 21],
  reviewItems: 2,
  /** Share of skill picks that go to a due review. */
  reviewShare: 0.3,
  repeat: {
    /** The same question never comes back inside this many days. */
    days: 30,
    /** The same numbers (another way of asking) are avoided for this many questions of the skill. */
    nearWindow: 15
  },
  frustration: { missesInARow: 2 },
  rewards: { passAlone: 5, passHelped: 3, missionTicket: 1, minAnswersForTicket: 6 },
  /** Guess chance per answer type, used by the ability model. */
  guess: { choice: 0.25, yesno: 0.5, compare: 0.33, pad: 0.02 } as Record<string, number>
};

export type LearnRules = typeof learnRules;
