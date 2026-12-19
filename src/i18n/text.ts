import type { Addressing } from '@/core/data/types';

export interface TextContext {
  name?: string;
  me?: string;
  addressing?: Addressing;
  /** Grammatical gender of the creature talking or being talked about. */
  creature?: Addressing;
}

/**
 * Fills a Hebrew line:
 *  {name} -> child's name, {me} -> creature's name,
 *  {g:boy form|girl form} -> the form that matches how the child is addressed,
 *  {c:male form|female form} -> the form that matches the creature.
 */
const MARK = '\u0000';
const FINAL: Record<string, string> = { כ: 'ך', מ: 'ם', נ: 'ן', פ: 'ף', צ: 'ץ' };

export function fill(line: string, ctx: TextContext = {}): string {
  const out = line
    .replace(/\{g:([^|}]*)\|([^}]*)\}/g, (_, m: string, f: string) => (ctx.addressing === 'f' ? f : m) + MARK)
    .replace(/\{c:([^|}]*)\|([^}]*)\}/g, (_, m: string, f: string) => (ctx.creature === 'f' ? f : m) + MARK)
    .replace(/\{name\}/g, ctx.name ?? '')
    .replace(/\{me\}/g, ctx.me ?? '');
  // "מוכנ{g:|ה}" must read "מוכן" for a boy: a letter left at the end of a word takes its final form.
  return out.replace(/([כמנפצ])\u0000(?![\u05D0-\u05EA])/g, (_, ch: string) => FINAL[ch]).replaceAll(MARK, '');
}

/** Picks a line, avoiding the one used last time when possible. */
export function pickLine(lines: string[], last?: string, rand: () => number = Math.random): string {
  if (lines.length <= 1) return lines[0] ?? '';
  const options = lines.filter((l) => l !== last);
  return options[Math.floor(rand() * options.length)];
}

export const GRADE_LETTERS = ['א', 'ב', 'ג', 'ד', 'ה', 'ו', 'ז', 'ח', 'ט'];
export const gradeName = (grade: number) => `כיתה ${GRADE_LETTERS[grade - 1] ?? grade}׳`;
/** Israeli schools: a child usually starts grade 1 (א) at age 6. */
export const suggestedGrade = (age: number) => Math.min(9, Math.max(1, age - 5));
