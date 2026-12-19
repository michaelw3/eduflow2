import { route, segments } from './router';
import { orderedSections, sections } from './sections';
import { Icon } from '@/ui/icons';
import { play } from '@/core/audio/sound';
import { parentUnlocked } from './state';
import { ScrollArea } from '@/ui/ScrollArea';

/** Navigation (bottom bar on phones, side rail on tablets) and the current section. */
export function Shell() {
  const parts = segments(route.value);
  const current = sections.get(parts[0] ?? 'home') ?? sections.require('home');
  const list = orderedSections();
  return (
    <div class="app has-nav">
      {current.scrolls ? (
        <ScrollArea key={current.id}>
          <current.component path={parts.slice(1)} />
        </ScrollArea>
      ) : (
        <main class="app-main fit" key={current.id}>
          <current.component path={parts.slice(1)} />
        </main>
      )}
      <nav class="nav" aria-label="ניווט ראשי">
        {list.map((s) => (
          <a
            key={s.id}
            href={`#/${s.id}`}
            aria-current={s.id === current.id ? 'page' : undefined}
            onClick={() => {
              play('tap');
              if (s.id !== 'parent') parentUnlocked.value = false;
            }}
          >
            <Icon name={s.icon} />
            {s.label}
          </a>
        ))}
      </nav>
    </div>
  );
}
