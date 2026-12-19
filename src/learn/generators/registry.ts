import { Registry } from '@/core/registry';
import type { Generator } from '../types';

/** Question generators by name. A skill names its generator in its pack. */
export const generators = new Registry<Generator>('generators');
