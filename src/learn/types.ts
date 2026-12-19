/**
 * Learning content types. Subjects, topics and skills come from "subject" packs;
 * the engine only ever sees these shapes and never names a subject.
 */

export interface Subject {
  id: string;
  name: string;
  order: number;
  color: string;
}

export interface TopicGate {
  topic: string;
  /** The base topic must reach this level (grade scale) before this topic opens above the child's grade. */
  level: number;
}

export interface Topic {
  id: string;
  subject: string;
  name: string;
  order: number;
  /** Curriculum span on the grade scale, e.g. [1, 4.99]. */
  from: number;
  to: number;
  gates: TopicGate[];
  icon: string;
}

export type AnswerMode = 'choice' | 'pad';

export interface LearnSpec {
  /** Widget id from the widget registry. */
  widget: string;
  /** Worked examples (3+), rotated so the Learn step varies. */
  examples: Record<string, number>[];
  /** Mentor lines per widget step id. Lines use {vars} from the widget and {g:..|..}. */
  lines: Record<string, string>;
}

export interface Skill {
  id: string;
  topic: string;
  subject: string;
  name: string;
  /** Difficulty on the grade scale (2.0 = start of grade 2). */
  grade: number;
  generator: string;
  params: Record<string, unknown>;
  /** Question kinds this skill may ask, with weights. */
  kinds: Record<string, number>;
  answer: AnswerMode;
  learn: LearnSpec;
  /** Four hint steps: nudge, picture (widget), worked step, full solution. */
  hints: [string, string, string, string];
  /** Optional hints for one question kind, when the general ones don't fit it. */
  hintsByKind: Record<string, [string, string, string, string]>;
  /** Targeted hints for known mistakes, by mistake id. */
  mistakes: Record<string, string>;
  pack: string;
}

/** One generated question. */
export interface Question {
  /** Unique identity: same key = same question (used by the seen-list). */
  key: string;
  /** Numbers identity: questions with the same numbers count as near copies. */
  numbersKey: string;
  skillId: string;
  kind: string;
  /** Spoken + shown prompt. `expr` is shown left to right with a box for the answer. */
  prompt?: string;
  expr?: string;
  /** Text the voice reads. */
  speech: string;
  answer: string;
  /** For choice answers: the options in display order. */
  options?: string[];
  /** Option or typed value -> mistake id, for targeted hints. */
  mistakeOf: Record<string, string>;
  answerMode: AnswerMode | 'yesno' | 'compare';
  /** Values the hint lines and widgets can use. */
  vars: Record<string, number | string>;
  /** A picture that is part of the question (a shape, a clock, a chart), drawn by the figure registry. */
  figure?: Figure;
  /** Hint picture for this question when it differs from the skill's Learn widget. */
  widget?: string;
}

export interface Figure {
  type: string;
  [key: string]: unknown;
}

export interface GeneratorContext {
  rand: () => number;
  /** Returns true if this key was seen recently and should be avoided. */
  seen: (key: string) => boolean;
  nearSeen: (numbersKey: string) => boolean;
}

export interface Generator {
  /** All question keys the skill can produce (used by the build-time variety check). */
  enumerate(skill: Skill): Iterable<string>;
  make(skill: Skill, kind: string, ctx: GeneratorContext): Question | null;
  /** Values and expression for a Learn example (the worked example the widget acts out). */
  example(skill: Skill, example: Record<string, number>): { vars: Record<string, number | string>; expr: string; speech: string; prompt?: string };
}
