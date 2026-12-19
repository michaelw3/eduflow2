import { activeChild } from '@/app/state';
import { world } from '@/world/catalog';
import { Companion } from '@/companion/Companion';
import { fill } from '@/i18n/text';

/** Shown for a section whose content arrives in a later update. Says so plainly. */
export function ComingSoon({ title, line }: { title: string; line: string }) {
  const child = activeChild.value!;
  const creature = world.creature(child.companionId) ?? world.starters()[0];
  const ctx = { name: child.name, addressing: child.addressing, me: creature.name, creature: creature.pronoun };
  return (
    <div class="card soon">
      <Companion creature={creature} mood="curious" size={160} />
      <h1 class="title">{title}</h1>
      <p class="hint" style={{ fontSize: '17px' }}>{fill(line, ctx)}</p>
    </div>
  );
}
