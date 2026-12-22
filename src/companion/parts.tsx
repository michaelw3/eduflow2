import type { JSX } from 'preact';
import type { CreatureRig } from '@/world/types';
import type { Anchors } from './anchors';
import { Registry } from '@/core/registry';
import { shade } from './color';
import type { WearSlot } from '@/wardrobe/types';

export interface Part {
  /** "back" parts are drawn behind the body, "front" parts on top of it. */
  layer: 'back' | 'front';
  /** Wearing something in one of these slots takes this part off (horns under a top hat). */
  hideWhenWearing?: WearSlot[];
  /** The part is itself something worn here (a wizard hat), so nothing else goes in that slot. */
  blocks?: WearSlot[];
  draw(colors: CreatureRig['colors'], a: Anchors): JSX.Element;
}

/** Body parts by name. A creature lists the parts it has in its pack. A new part is one entry here. */
export const parts = new Registry<Part>('creature parts');

parts.register('wings', {
  layer: 'back',
  draw: (c) => (
    <g class="cp-flap">
      <ellipse cx="42" cy="104" rx="26" ry="18" fill={c.accent} transform="rotate(-30 42 104)" />
      <ellipse cx="158" cy="104" rx="26" ry="18" fill={c.accent} transform="rotate(30 158 104)" />
    </g>
  )
});
parts.register('horns', {
  layer: 'front',
  hideWhenWearing: ['hat'],
  draw: (c, a) => <path d={`M72 ${a.headTop - 2} l-6 -22 l18 14z M128 ${a.headTop - 2} l6 -22 l-18 14z`} fill={c.detail} />
});
parts.register('dragonTail', {
  layer: 'back',
  draw: (c) => (
    <g class="cp-wag">
      <path d="M150 150 q34 6 30 -26 q-2 14 -22 12" fill={shade(c.body, -0.15)} />
      <path d="M178 122 q8 -10 4 -20 q-6 8 -12 10 q4 4 8 10z" fill={c.detail} />
    </g>
  )
});
parts.register('floppyEars', {
  layer: 'front',
  draw: (c, a) => (
    <g>
      <path d={`M54 ${a.headTop + 22} q-22 6 -18 46 q6 12 18 2 q8 -26 12 -40z`} fill={c.accent} />
      <path d={`M146 ${a.headTop + 22} q22 6 18 46 q-6 12 -18 2 q-8 -26 -12 -40z`} fill={c.accent} />
    </g>
  )
});
parts.register('puppyNose', {
  layer: 'front',
  draw: (c, a) => <ellipse cx="100" cy={a.mouthY - 8} rx="8" ry="6" fill={c.detail} />
});
parts.register('puppyTail', {
  layer: 'back',
  draw: (c) => <path class="cp-wag" d="M152 150 q26 -6 26 -34" stroke={c.accent} stroke-width="10" stroke-linecap="round" fill="none" />
});
parts.register('wizardHat', {
  layer: 'front',
  blocks: ['hat'],
  draw: (c, a) => (
    <g>
      <path d={`M60 ${a.headTop + 8} L100 ${a.headTop - 46} L140 ${a.headTop + 8}z`} fill={c.accent} />
      <ellipse cx="100" cy={a.headTop + 8} rx="50" ry="9" fill={c.accent} />
      <path d={`M104 ${a.headTop - 24} l3 7 7 1 -5 5 1 7 -6 -4 -6 4 1 -7 -5 -5 7 -1z`} fill={c.detail} />
      <circle cx="100" cy={a.headTop - 46} r="5" fill={c.detail} />
    </g>
  )
});
parts.register('sparkles', {
  layer: 'front',
  draw: (c) => (
    <g class="cp-twinkle" fill={c.detail}>
      <path d="M30 70 l3 8 8 3 -8 3 -3 8 -3 -8 -8 -3 8 -3z" />
      <path d="M170 140 l2 6 6 2 -6 2 -2 6 -2 -6 -6 -2 6 -2z" />
    </g>
  )
});
parts.register('antenna', {
  layer: 'front',
  hideWhenWearing: ['hat'],
  draw: (c, a) => (
    <g class="cp-wag">
      <line x1="100" y1={a.headTop} x2="100" y2={a.headTop - 26} stroke={c.accent} stroke-width="5" stroke-linecap="round" />
      <circle cx="100" cy={a.headTop - 30} r="8" fill={c.detail} />
    </g>
  )
});
parts.register('bolts', {
  layer: 'front',
  draw: (c, a) => (
    <g fill={c.accent}>
      <rect x="30" y={a.eyeY - 8} width="12" height="18" rx="4" />
      <rect x="158" y={a.eyeY - 8} width="12" height="18" rx="4" />
    </g>
  )
});
parts.register('chestLight', {
  layer: 'front',
  draw: (c, a) => <circle class="cp-pulse" cx="100" cy={a.neckY + 6} r="7" fill={c.detail} />
});
parts.register('shine', {
  layer: 'front',
  draw: (c) => <ellipse cx="68" cy="92" rx="10" ry="16" fill={c.detail} opacity=".55" transform="rotate(20 68 92)" />
});
parts.register('drip', {
  layer: 'front',
  draw: (c) => <path d="M140 160 q4 14 0 18 q-6 2 -6 -6 q0 -6 6 -12z" fill={c.accent} opacity=".8" />
});
parts.register('owlTufts', {
  layer: 'front',
  hideWhenWearing: ['hat'],
  draw: (c, a) => <path d={`M58 ${a.headTop + 14} l-4 -26 l22 16z M142 ${a.headTop + 14} l4 -26 l-22 16z`} fill={c.accent} />
});
parts.register('beak', {
  layer: 'front',
  draw: (c, a) => <path d={`M92 ${a.mouthY - 12} L100 ${a.mouthY + 2} L108 ${a.mouthY - 12}z`} fill={c.detail} />
});
parts.register('owlWings', {
  layer: 'back',
  draw: (c) => (
    <g class="cp-flap">
      <path d="M44 100 q-18 30 4 66 q10 -30 10 -60z" fill={c.accent} />
      <path d="M156 100 q18 30 -4 66 q-10 -30 -10 -60z" fill={c.accent} />
    </g>
  )
});
