import { useEffect, useState } from 'preact/hooks';
import { activeChild, getRepo, logEvent } from '@/app/state';
import { world } from '@/world/catalog';
import { Companion } from '@/companion/Companion';
import type { Mood } from '@/companion/types';
import { fill, pickLine } from '@/i18n/text';
import { play } from '@/core/audio/sound';
import { speak } from '@/core/audio/voice';
import { buzz } from '@/core/haptics';
import { TopBar } from '@/ui/TopBar';
import { Icon } from '@/ui/icons';
import { currentStreak, learningDays, weekStrip } from '@/core/habits';
import { now } from '@/core/clock';
import type { AppEvent } from '@/core/data/types';
import { useFitSize } from '@/ui/useFitSize';
import { family } from '@/app/state';
import { go } from '@/app/router';
import { missionFor } from '@/app/missions';
import { RoomLayers, roomStyle } from '@/shop/screens/RoomLayers';
import { room as kidRoom, worn as kidWorn } from '@/shop/service';
import { shop } from '@/shop/catalog';

let greetedThisSession = false;

export function Home() {
  const child = activeChild.value!;
  const creature = world.creature(child.companionId) ?? world.starters()[0];
  const ctx = { name: child.name, addressing: child.addressing, me: creature.name, creature: creature.pronoun };
  const hour = new Date(now()).getHours();
  const late = hour >= 21 || hour < 6;

  const [line, setLine] = useState(() => fill(pickLine(late ? creature.lines.sleepy : creature.lines.greet), ctx));
  const [mood, setMood] = useState<Mood>(late ? 'sleepy' : 'happy');
  const [pokes, setPokes] = useState(0);
  const [events, setEvents] = useState<AppEvent[]>([]);
  const room = useFitSize<HTMLDivElement>({ heightShare: 1, widthShare: 0.62, min: 96, max: 340, reserve: 118 });

  useEffect(() => {
    void getRepo().events({ childId: child.id }).then(setEvents);
    if (!greetedThisSession) {
      greetedThisSession = true;
      void speak(line);
    }
    const calm = setTimeout(() => setMood((m) => (m === 'happy' ? 'idle' : m)), 4000);
    return () => clearTimeout(calm);
  }, [child.id]);

  const days = learningDays(events);
  const today = now();

  const tapPet = () => {
    play('pop');
    void buzz();
    const next = fill(pickLine(creature.lines.tap, line), ctx);
    setLine(next);
    setMood('happy');
    setPokes((p) => p + 1);
    void speak(next);
    void logEvent('companion.petted', { creatureId: creature.id });
  };

  const mission = missionFor();
  const minutes = family.value?.settings.sessionMinutes ?? 6;

  return (
    <>
      <TopBar streak={currentStreak(days, today)} greeting={fill(late ? 'ערב טוב, {name}!' : hour < 12 ? 'בוקר טוב, {name}!' : 'היי {name}!', ctx)} />
      <div class="home-grid">
        <div class="room" ref={room.ref} style={roomStyle(kidRoom.value, room.size)}>
          <RoomLayers rm={kidRoom.value} />
          <div class="bubble fading" key={line} aria-live="polite">{line}</div>
          <button class="room-pet" aria-label={`ללטף את ${creature.name}`} onClick={tapPet}>
            <Companion creature={creature} mood={mood} size={room.size} pokes={pokes} worn={kidWorn.value} />
          </button>
          {kidRoom.value.held && <span class="sr-held" style={{ fontSize: 'calc(var(--u) * 0.8)' }}>{shop.toy(kidRoom.value.held)?.icon}</span>}
          <div class="room-foot">
            {creature.name} · {creature.species}
          </div>
        </div>

        <div class="home-side">
          <div class="card stack">
            <div class="row between">
              <div>
                <div class="label">המשימה של היום</div>
                <div class="title">{mission?.title ?? 'שיעורים בדרך'}</div>
              </div>
              <div class="row small muted" style={{ gap: '4px' }}>
                <Icon name="clock" size={16} /> {minutes} דק׳
              </div>
            </div>
            <div class="steps3" aria-hidden="true">
              <span class="on">לומדים</span>
              <span>מתאמנים</span>
              <span>בודקים</span>
            </div>
            <button
              class="btn block"
              disabled={!mission}
              onClick={() => {
                if (!mission) return;
                play('pop');
                go(mission.path);
              }}
            >
              יוצאים למשימה
            </button>
            {mission ? (
              <button class="link-btn mission-other" onClick={() => go('/map')}>
                משהו אחר?
              </button>
            ) : (
              <p class="hint center mission-hint">{fill('{me} {c:מכין|מכינה} את השיעורים הראשונים.', ctx)}</p>
            )}
          </div>

          <div class="card row between" style={{ padding: '12px 14px', gap: '8px' }}>
            <div style={{ fontSize: "14px", fontWeight: 700, whiteSpace: "nowrap" }}>השבוע שלי</div>
            <div class="week">
              {weekStrip(days, today).map((d) => (
                <span key={d.key} class={d.done ? 'done' : d.isToday ? 'today' : ''} aria-label={`${d.letter}${d.done ? ', למדתי' : ''}`}>
                  {d.letter}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
