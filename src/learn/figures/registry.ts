import type { ComponentType } from 'preact';
import { Registry } from '@/core/registry';
import type { Figure } from '../types';

export interface FigureProps {
  figure: Figure;
  /** The answer, once the question is solved (some figures show it, e.g. a clock's hands). */
  answer?: string;
}

/**
 * Pictures that are part of a question (shapes, clocks, charts, fraction pictures).
 * Generators put `figure: { type, ...data }` on a question; the type names a registered figure.
 */
export const figures = new Registry<ComponentType<FigureProps>>('question figures');
