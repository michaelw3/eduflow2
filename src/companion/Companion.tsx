import './VectorCompanion';
import type { CompanionProps } from './types';
import { companionRenderers } from './types';

/** Shows any creature with whatever renderer its pack asks for (falls back to vector art). */
export function Companion(props: CompanionProps) {
  const Renderer = companionRenderers.get(props.creature.rig.renderer) ?? companionRenderers.require('vector');
  return <Renderer {...props} />;
}
