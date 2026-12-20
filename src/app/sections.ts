import type { ComponentType } from 'preact';
import { Registry } from '@/core/registry';
import type { Child } from '@/core/data/types';

/**
 * The app's main sections (navigation tabs). Each feature registers its own section,
 * so adding one later doesn't touch the shell.
 */
export interface Section {
  id: string;
  label: string;
  icon: string;
  order: number;
  component: ComponentType<{ path: string[] }>;
  /** Kid screens never scroll (Mike's rule). Only adult screens set this. */
  scrolls?: boolean;
}

export const sections = new Registry<Section>('sections');

export const orderedSections = () => sections.all().sort((a, b) => a.order - b.order);

/**
 * Full-screen pages outside the navigation (a lesson, a game). Routed by their first path part,
 * e.g. "#/lesson/addsub" opens the "lesson" screen with path ["addsub"].
 */
export const fullScreens = new Registry<ComponentType<{ path: string[] }>>('full screens');

/** Cards in the parent area added by features (learning, tasks...), shown in order after "children". */
export interface ParentPanel {
  order: number;
  component: ComponentType;
}
export const parentPanels = new Registry<ParentPanel>('parent panels');

/**
 * Sections inside one child's page in the parent area (learning, tasks, settings, later the store...).
 * Everything a parent sees or changes for a child lives in one of these, so it can never be mixed up with another child.
 */
export interface ChildPanel {
  label: string;
  order: number;
  component: ComponentType<{ child: Child }>;
}
export const childPanels = new Registry<ChildPanel>('child panels');
