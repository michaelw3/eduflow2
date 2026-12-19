import { useState } from 'preact/hooks';
import { world } from '@/world/catalog';
import { Companion } from '@/companion/Companion';
import { CreaturePicker } from '@/ui/CreaturePicker';
import { fill, pickLine } from '@/i18n/text';
import type { Child } from '@/core/data/types';
import { play } from '@/core/audio/sound';
import { speak } from '@/core/audio/voice';
import { useFitSize } from '@/ui/useFitSize';

/** The child chooses a first companion (free). Shown to the child, so the words are for them. */
export function PickCompanion({ child, onPicked }: { child: Child; onPicked: (creatureId: string) => void | Promise<void> }) {
  const starters = world.starters();
  const [selected, setSelected] = useState(starters[0].id);
  const [pokes, setPokes] = useState(0);
  const [busy, setBusy] = useState(false);
  const box = useFitSize<HTMLDivElement>({ heightShare: 0.95, widthShare: 0.7, min: 100, max: 260 });
  const creature = world.creature(selected)!;
  const ctx = { name: child.name, addressing: child.addressing, me: creature.name };

  return (
    <div class="ob fit">
      <div class="stack center" style={{ gap: '6px' }}>
        <h1 class="big-title">{fill('{name}, בחר{g:|י} חבר!', ctx)}</h1>
        <p class="muted">{fill('החבר ילמד איתך, ישחק איתך ויגדל איתך.', ctx)}</p>
      </div>
      <div class="grow-box" ref={box.ref}>
      <button
        class="center"
        style={{ borderRadius: '50%' }}
        aria-label={`ללטף את ${creature.name}`}
        onClick={() => {
          play('pop');
          setPokes(pokes + 1);
          void speak(fill(pickLine(creature.lines.tap), ctx));
        }}
      >
        <Companion creature={creature} mood={pokes % 2 ? 'happy' : 'idle'} size={box.size} pokes={pokes} />
      </button>
      </div>
      <div class="card stack center" style={{ gap: '4px' }}>
        <div class="title">
          {creature.name} <span class="muted" style={{ fontSize: '16px', fontWeight: 600 }}>· {creature.species}</span>
        </div>
        <p class="hint" style={{ fontSize: '16px' }}>{creature.blurb}</p>
      </div>
      <CreaturePicker
        creatures={starters}
        selected={selected}
        onSelect={(id) => {
          setSelected(id);
          const c = world.creature(id)!;
          void speak(`${c.name}. ${c.blurb}`);
        }}
      />
      <div class="ob-actions" style={{ marginTop: 0 }}>
        <button
          class="btn block"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            play('unlock');
            try {
              await onPicked(selected);
            } finally {
              setBusy(false);
            }
          }}
        >
          {fill(`בוחר{g:|ת} ב${creature.name}`, ctx)}
        </button>
      </div>
    </div>
  );
}
