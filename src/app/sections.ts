import type { ComponentType } from 'preact';
import { Registry } from '@/core/registry';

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
