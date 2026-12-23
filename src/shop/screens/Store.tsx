import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { activeChild, logEvent } from '@/app/state';
import { world } from '@/world/catalog';
import { Companion } from '@/companion/Companion';
import type { Mood } from '@/companion/types';
import { TopBar } from '@/ui/TopBar';
import { Icon } from '@/ui/icons';
import { Sheet } from '@/ui/controls';
import { useFitSize } from '@/ui/useFitSize';
import { play } from '@/core/audio/sound';
import { fill, pickLine } from '@/i18n/text';
import { wardrobe } from '@/wardrobe/catalog';
import { blockedSlots } from '@/wardrobe/render';
import { WEAR_SLOTS, type WearSlot } from '@/wardrobe/types';
import { shop, spotScreen } from '../catalog';
import { freeSpot, spotsOf, storedOf } from '../logic';
import type { ShopKind, SpotKind } from '../types';
import { affords, buy, coins, feed, fridge, moveFurniture, needs, owned, playWith, putFurniture, room, setTheme, storeFurniture, wear, worn } from '../service';
import { WearThumb } from './Thumb';

type Tab = 'wear' | 'food' | 'toy' | 'decor' | 'friends';
type View = 'shop' | 'mine';
const TABS: { id: Tab; label: string; icon: string }[] = [
  { id: 'wear', label: 'מלתחה', icon: '🎩' },
  { id: 'food', label: 'אוכל', icon: '🍎' },
  { id: 'toy', label: 'משחקים', icon: '🧸' },
  { id: 'decor', label: 'חדר', icon: '🛋️' },
  { id: 'friends', label: 'חברים', icon: '🐾' }
];
/** What the second row calls "what I have" in each tab. */
const MINE: Record<'food' | 'toy' | 'decor', { icon: string; label: string }> = {
  food: { icon: '🧊', label: 'מקרר' },
  toy: { icon: '🗄️', label: 'ארון המשחקים' },
  decor: { icon: '📦', label: 'מחסן' }
};
const PER = 3;

interface Card {
  id: string;
  kind: ShopKind;
  name: string;
  art: ComponentChildren;
  sub: string;
  state: 'buy' | 'owned' | 'on' | 'use';
  price?: number;
  disabled?: boolean;
  /** Emoji dragged along with a finger (food in the fridge). */
  icon?: string;
}

interface Drag {
  payload: string;
  icon: string;
  x: number;
  y: number;
}

/** Drag with a finger or a mouse. A short touch is a tap. Drop targets are marked with data-drop. */
function useDrag(onDrop: (payload: string, target: string | null) => void) {
  const [drag, setDrag] = useState<Drag | null>(null);
  const start = (e: PointerEvent, payload: string, icon: string, onTap: () => void) => {
    const x0 = e.clientX;
    const y0 = e.clientY;
    let moved = false;
    const move = (m: PointerEvent) => {
      if (!moved && Math.hypot(m.clientX - x0, m.clientY - y0) < 8) return;
      moved = true;
      setDrag({ payload, icon, x: m.clientX, y: m.clientY });
    };
    const up = (u: PointerEvent) => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      setDrag(null);
      if (!moved) return onTap();
      const target = (document.elementFromPoint(u.clientX, u.clientY) as HTMLElement | null)?.closest<HTMLElement>('[data-drop]');
      onDrop(payload, target?.dataset.drop ?? null);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  };
  return { drag, start };
}

const Bar = ({ label, icon, value }: { label: string; icon: string; value: number }) => (
  <div class="sr-need" role="img" aria-label={`${label} ${value}`}>
    <span class="sr-need-l">
      <span aria-hidden="true">{icon}</span>
      {label}
    </span>
    <span class="sr-bar">
      <i class={value < 30 ? 'low' : ''} style={{ width: `${value}%` }} />
    </span>
  </div>
);

const Fridge = () => (
  <svg viewBox="0 0 60 92" aria-hidden="true">
    <rect x="4" y="2" width="52" height="88" rx="8" fill="#EEF2F7" stroke="#B7C3D4" stroke-width="3" />
    <line x1="4" y1="36" x2="56" y2="36" stroke="#B7C3D4" stroke-width="3" />
    <rect x="44" y="12" width="5" height="16" rx="2.5" fill="#8FA1B8" />
    <rect x="44" y="46" width="5" height="24" rx="2.5" fill="#8FA1B8" />
  </svg>
);
const Closet = () => (
  <svg viewBox="0 0 60 92" aria-hidden="true">
    <rect x="4" y="2" width="52" height="88" rx="6" fill="#C9965E" stroke="#8E5F2C" stroke-width="3" />
    <line x1="30" y1="4" x2="30" y2="88" stroke="#8E5F2C" stroke-width="3" />
    <circle cx="24" cy="48" r="3" fill="#F3D9A8" />
    <circle cx="36" cy="48" r="3" fill="#F3D9A8" />
  </svg>
);

export function Store() {
  const child = activeChild.value!;
  const creature = world.creature(child.companionId) ?? world.starters()[0];
  const shape = creature.rig.shape;
  const blocked = blockedSlots(creature.rig.parts);

  const [tab, setTab] = useState<Tab>('wear');
  const [slot, setSlot] = useState<WearSlot>('hat');
  const [view, setView] = useState<View>('shop');
  const [page, setPage] = useState(0);
  const [buying, setBuying] = useState<{ kind: ShopKind; id: string } | null>(null);
  const [swap, setSwap] = useState<string | null>(null);
  const [spotSheet, setSpotSheet] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);
  const [say, setSay] = useState<string | null>(null);
  const [override, setOverride] = useState<Mood | null>(null);
  const [pokes, setPokes] = useState(0);
  const sayTimer = useRef<number>();
  const petBox = useFitSize<HTMLDivElement>({ heightShare: 0.8, widthShare: 0.42, min: 72, max: 300 });

  const n = needs.value;
  const rm = room.value;
  const theme = shop.theme(rm.theme ?? '') ?? shop.themes()[0];
  const geo = shop.geometry();
  const u = petBox.size * 0.3;

  const speak = (t: string, mood?: Mood) => {
    setSay(t);
    clearTimeout(sayTimer.current);
    sayTimer.current = window.setTimeout(() => {
      setSay(null);
      setOverride(null);
    }, 3500);
    if (mood) setOverride(mood);
  };
  useEffect(() => {
    if (n.full < 35) speak('בא לי משהו טעים!', 'comfort');
    return () => clearTimeout(sayTimer.current);
  }, [child.id]);

  const goTab = (t: Tab) => {
    play('tap');
    setTab(t);
    setView('shop');
    setPage(0);
    setPicked(null);
  };
  const goView = (v: View) => {
    play('tap');
    setView(v);
    setPage(0);
    setPicked(null);
  };

  // ---- feeding, playing --------------------------------------------------------------------
  const eat = async (foodId: string) => {
    const f = shop.food(foodId);
    if (!f || !(fridge.value[foodId] > 0)) return;
    if (await feed(foodId)) {
      play('happy');
      setPokes((p) => p + 1);
      speak(`${f.icon} מממ, טעים! תודה!`, 'happy');
    }
    setPicked(null);
  };
  const tapPet = () => {
    if (picked) return void eat(picked);
    play('pop');
    setPokes((p) => p + 1);
    const ctx = { name: child.name, addressing: child.addressing, me: creature.name, creature: creature.pronoun };
    speak(n.full < 35 && pokes % 2 === 0 ? 'בא לי משהו טעים!' : fill(pickLine(creature.lines.tap, say ?? ''), ctx), 'happy');
    void logEvent('companion.petted', { creatureId: creature.id });
  };

  const { drag, start } = useDrag((payload, target) => {
    if (payload.startsWith('food:') && target === 'pet') return void eat(payload.slice(5));
    if (payload.startsWith('spot:')) {
      const from = payload.slice(5);
      if (target === 'storage') return void storeFurniture(from).then(() => speak('הפריט במחסן, והוא עדיין שלך.'));
      if (target?.startsWith('spot:') && target !== payload) {
        const to = target.slice(5);
        if (shop.spot(from)?.kind === shop.spot(to)?.kind) return void moveFurniture(from, to);
        speak('הפריט הזה לא מתאים למקום הזה.');
      }
    }
  });

  // ---- cards ---------------------------------------------------------------------------------
  const decorKinds: SpotKind[] = ['wall', 'floor'];
  const storedAll = () => decorKinds.flatMap((k) => storedOf(rm, owned.value.decor, k));

  const cards = (): Card[] => {
    if (tab === 'wear') {
      return wardrobe.bySlot(slot).map((it) => {
        const has = owned.value.wear.has(it.id);
        const on = worn.value[slot] === it.id;
        return { id: it.id, kind: 'wear', name: it.name, art: <WearThumb itemId={it.id} shape={shape} />, sub: on ? 'לובשים ✔' : has ? 'שלך ✔' : `🪙 ${it.price}`, state: on ? 'on' : has ? 'owned' : 'buy', price: it.price, disabled: blocked.has(slot) };
      });
    }
    if (tab === 'food') {
      if (view === 'mine') return shop.foods().filter((f) => fridge.value[f.id] > 0).map((f) => ({ id: f.id, kind: 'food' as const, name: f.name, art: <span class="sr-emoji">{f.icon}</span>, sub: `×${fridge.value[f.id]}`, state: 'use' as const, icon: f.icon }));
      return shop.foods().map((f) => ({ id: f.id, kind: 'food' as const, name: f.name, art: <span class="sr-emoji">{f.icon}</span>, sub: `🪙 ${f.price}`, state: 'buy' as const, price: f.price }));
    }
    if (tab === 'toy') {
      const held = rm.held;
      if (view === 'mine') return shop.toys().filter((t) => owned.value.toy.has(t.id)).map((t) => ({ id: t.id, kind: 'toy' as const, name: t.name, art: <span class="sr-emoji">{t.icon}</span>, sub: held === t.id ? 'אצלי ✔' : 'לשחק', state: held === t.id ? ('on' as const) : ('use' as const) }));
      return shop.toys().map((t) => ({ id: t.id, kind: 'toy' as const, name: t.name, art: <span class="sr-emoji">{t.icon}</span>, sub: owned.value.toy.has(t.id) ? 'בארון ✔' : `🪙 ${t.price}`, state: owned.value.toy.has(t.id) ? ('owned' as const) : ('buy' as const), price: t.price }));
    }
    if (tab === 'decor') {
      if (view === 'mine') return storedAll().map((d) => ({ id: d.id, kind: 'decor' as const, name: d.name, art: <span class="sr-emoji">{d.icon}</span>, sub: 'להניח', state: 'use' as const }));
      const placed = new Set(Object.values(rm.spots).filter(Boolean));
      const out: Card[] = shop.decor().map((d) => {
        const has = owned.value.decor.has(d.id);
        return { id: d.id, kind: 'decor', name: d.name, art: <span class="sr-emoji">{d.icon}</span>, sub: has ? (placed.has(d.id) ? 'בחדר ✔' : 'במחסן ✔') : `🪙 ${d.price}`, state: has ? 'owned' : 'buy', price: d.price };
      });
      for (const t of shop.themes()) {
        const has = owned.value.theme.has(t.id) || t.price === 0;
        out.push({ id: t.id, kind: 'theme', name: t.name, art: <span class="sr-emoji">{t.icon}</span>, sub: rm.theme === t.id ? 'בחדר ✔' : has ? 'שלך ✔' : `🪙 ${t.price}`, state: rm.theme === t.id ? 'on' : has ? 'owned' : 'buy', price: t.price });
      }
      return out;
    }
    return [];
  };

  const onCard = async (c: Card) => {
    play('tap');
    if (c.disabled) return speak(`זה לא מתאים ל${creature.name}.`);
    if (c.kind === 'wear') {
      if (c.state === 'buy') return setBuying({ kind: 'wear', id: c.id });
      return void wear(slot, c.state === 'on' ? null : c.id);
    }
    if (c.kind === 'food') {
      if (view === 'shop') return setBuying({ kind: 'food', id: c.id });
      setPicked(picked === c.id ? null : c.id);
      return speak(picked === c.id ? '' : 'גוררים אליי את האוכל, או נוגעים בי.');
    }
    if (c.kind === 'toy') {
      if (view === 'shop') return c.state === 'buy' ? setBuying({ kind: 'toy', id: c.id }) : speak('הצעצוע כבר בארון. נבחר אותו משם.');
      return void playWith(c.state === 'on' ? null : c.id);
    }
    if (c.kind === 'theme') return c.state === 'buy' ? setBuying({ kind: 'theme', id: c.id }) : void setTheme(c.id);
    // furniture
    if (view === 'shop' && c.state === 'buy') return setBuying({ kind: 'decor', id: c.id });
    return void placeFurniture(c.id);
  };

  /** Puts furniture in a free spot of its kind, or asks what to swap out when that kind is full. */
  const placeFurniture = async (decorId: string) => {
    const d = shop.decorItem(decorId);
    if (!d) return;
    const free = freeSpot(rm, d.place);
    if (free) {
      await putFurniture(free.id, decorId);
      return speak('הנחתי בחדר. נראה יפה!', 'happy');
    }
    setSwap(decorId);
  };

  const confirmBuy = async () => {
    if (!buying) return;
    const { kind, id } = buying;
    const ok = await buy(kind, id);
    setBuying(null);
    if (!ok) return speak('עוד אין מספיק מטבעות.');
    play('unlock');
    if (kind === 'wear') await wear(slot, id);
    if (kind === 'theme') await setTheme(id);
    if (kind === 'decor') await placeFurniture(id);
    if (kind === 'food') speak('האוכל במקרר. גוררים אותו אליי!', 'happy');
    if (kind === 'toy') speak('הצעצוע בארון. בוחרים אותו ושמים לי ביד!', 'happy');
  };

  // ---- shelf --------------------------------------------------------------------------------------
  const list = cards();
  const pages = Math.max(1, Math.ceil(list.length / PER));
  const at = Math.min(page, pages - 1);
  const shown = list.slice(at * PER, at * PER + PER);
  const mine = tab === 'food' || tab === 'toy' || tab === 'decor' ? MINE[tab] : null;
  const emptyMine = view === 'mine' && list.length === 0;

  const previewWorn = buying?.kind === 'wear' ? { ...worn.value, [wardrobe.item(buying.id)!.slot]: buying.id } : worn.value;
  const buyInfo = buying
    ? buying.kind === 'wear' ? wardrobe.item(buying.id)
      : buying.kind === 'food' ? shop.food(buying.id)
      : buying.kind === 'toy' ? shop.toy(buying.id)
      : buying.kind === 'decor' ? shop.decorItem(buying.id)
      : shop.theme(buying.id)
    : null;
  const buyPrice = buyInfo?.price ?? 0;

  const mood: Mood = override ?? (n.full < 30 ? 'comfort' : n.energy < 25 ? 'sleepy' : 'idle');
  const held = rm.held ? shop.toy(rm.held) : undefined;

  const spotFor = (id: string) => shop.spot(id);
  const openSpot = (id: string) => editing && setSpotSheet(id);

  return (
    <div class="sr">
      <TopBar streak={0} />
      <div class="sr-needs">
        <Bar label="שובע" icon="🍎" value={n.full} />
        <Bar label="מצב רוח" icon="😊" value={n.mood} />
        <Bar label="אנרגיה" icon="⚡" value={n.energy} />
      </div>
      <div class="sr-tools">
        <button class="ib" aria-pressed={editing} onClick={() => { play('tap'); setEditing(!editing); }}>
          <span class="ic">{editing ? '✔' : '✏️'}</span>
          {editing ? 'סיום' : 'עריכת חדר'}
        </button>
        <button class="ib" data-drop="storage" onClick={() => { goTab('decor'); setView('mine'); }}>
          <span class="ic">📦</span>
          מחסן
        </button>
      </div>

      <div class="sr-room" ref={petBox.ref} style={{ '--wall': theme.wall, '--floor': theme.floor, '--hz': `${geo.horizon}%`, '--u': `${u}px` }}>
        <div class="sr-wall" />
        <div class="sr-floor" />
        <div class="sr-window" aria-hidden="true">
          <i /><i /><i /><i />
        </div>
        <button class="sr-furn fridge" aria-label="מקרר" onClick={() => { goTab('food'); setView('mine'); }}>
          <Fridge />
        </button>
        <span class="sr-flabel fridge">מקרר</span>
        <button class="sr-furn closet" aria-label="ארון המשחקים" onClick={() => { goTab('toy'); setView('mine'); }}>
          <Closet />
        </button>
        <span class="sr-flabel closet">ארון</span>

        {shop.spots().map((s) => {
          const id = rm.spots[s.id];
          const d = id ? shop.decorItem(id) : undefined;
          const p = spotScreen(s, geo);
          const cls = `sr-item ${s.kind}`;
          const pos = { left: `${p.x}%`, top: `${p.y}%` };
          if (d) {
            return (
              <button key={s.id} class={`${cls}${editing ? ' edit' : ''}`} style={{ ...pos, fontSize: `calc(var(--u) * ${d.size})` }} data-drop={`spot:${s.id}`} aria-label={d.name} onPointerDown={editing ? (e) => start(e, `spot:${s.id}`, d.icon, () => openSpot(s.id)) : undefined}>
                {d.icon}
              </button>
            );
          }
          return editing ? (
            <button key={s.id} class={`${cls} empty`} style={pos} data-drop={`spot:${s.id}`} aria-label="מקום פנוי" onClick={() => openSpot(s.id)}>
              ＋
            </button>
          ) : null;
        })}

        {say && <div class="sr-bubble" aria-live="polite">{say}</div>}
        <button class="sr-pet" data-drop="pet" aria-label={`ללטף את ${creature.name}`} onClick={tapPet} style={{ width: petBox.size, height: petBox.size }}>
          <Companion creature={creature} mood={mood} size={petBox.size} pokes={pokes} worn={previewWorn} />
        </button>
        {held && <span class="sr-held" style={{ fontSize: `calc(var(--u) * 0.8)` }}>{held.icon}</span>}
        {picked && <div class="sr-hint">נוגעים בי כדי להאכיל</div>}
      </div>

      <div class="sr-tabs" role="tablist">
        {TABS.map((t) => (
          <button key={t.id} role="tab" class="sr-tab" aria-selected={tab === t.id} onClick={() => goTab(t.id)}>
            <span class="ic">{t.icon}</span>
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'wear' && (
        <div class="sr-seg">
          {WEAR_SLOTS.map((s) => (
            <button key={s.id} class="ib" aria-pressed={slot === s.id} onClick={() => { play('tap'); setSlot(s.id); setPage(0); }}>
              <span class="ic">{s.icon}</span>
              {s.label}
            </button>
          ))}
        </div>
      )}
      {mine && (
        <div class="sr-seg">
          <button class="ib" aria-pressed={view === 'shop'} onClick={() => goView('shop')}>
            <span class="ic">🛍️</span>
            חנות
          </button>
          <button class="ib" aria-pressed={view === 'mine'} onClick={() => goView('mine')}>
            <span class="ic">{mine.icon}</span>
            {mine.label}
          </button>
        </div>
      )}

      {tab === 'friends' ? (
        <div class="sr-friends">
          <div class="sr-emoji">🐾</div>
          <b>חברים חדשים</b>
          <span>מנטורים חדשים נפתחים לפי הרגלי למידה, כמו שבוע ברצף. זה יגיע בהמשך.</span>
        </div>
      ) : (
        <>
          <div class="sr-shelf">
            <button class="slide-arrow" aria-label="הקודם" disabled={at === 0} onClick={() => setPage(at - 1)}>
              <Icon name="back" size={20} />
            </button>
            <div class="sr-cards">
              {emptyMine && <div class="sr-empty">{tab === 'food' ? 'המקרר ריק. אפשר לקנות אוכל בחנות.' : tab === 'toy' ? 'הארון ריק. אפשר לקנות צעצועים בחנות.' : 'המחסן ריק.'}</div>}
              {shown.map((c) => (
                <button
                  key={`${c.kind}${c.id}`}
                  class={`sr-card ${c.state}`}
                  aria-label={`${c.name}, ${c.sub}`}
                  disabled={c.disabled}
                  onPointerDown={c.kind === 'food' && view === 'mine' ? (e) => start(e, `food:${c.id}`, c.icon ?? '🍎', () => void onCard(c)) : undefined}
                  onClick={c.kind === 'food' && view === 'mine' ? undefined : () => void onCard(c)}
                >
                  <span class="sr-art">{c.art}</span>
                  <span class="sr-name">{c.name}</span>
                  <span class="sr-sub">{c.sub}</span>
                </button>
              ))}
            </div>
            <button class="slide-arrow" aria-label="הבא" disabled={at >= pages - 1} onClick={() => setPage(at + 1)}>
              <Icon name="next" size={20} />
            </button>
          </div>
          <div class="picker-dots" aria-hidden="true" style={{ visibility: pages > 1 ? 'visible' : 'hidden' }}>
            {Array.from({ length: pages }, (_, i) => (
              <span key={i} class={i === at ? 'on' : ''} />
            ))}
          </div>
        </>
      )}

      {drag && <div class="sr-ghost" style={{ left: drag.x, top: drag.y }}>{drag.icon}</div>}

      {buying && buyInfo && (
        <Sheet title={`לקנות: ${buyInfo.name}?`} onClose={() => setBuying(null)}>
          <div class="sr-buy">
            <span class="sr-emoji">{'icon' in buyInfo ? buyInfo.icon : ''}</span>
            <b>🪙 {buyPrice}</b>
            {!affords(buyPrice) && <span class="muted">חסרים {buyPrice - coins.value} מטבעות</span>}
          </div>
          <div class="row" style={{ gap: '10px' }}>
            <button class="btn" disabled={!affords(buyPrice)} onClick={() => void confirmBuy()}>
              <span class="ic">🛍️</span>
              לקנות
            </button>
            <button class="btn secondary" onClick={() => setBuying(null)}>
              לא עכשיו
            </button>
          </div>
        </Sheet>
      )}

      {swap && (
        <Sheet title="המקום מלא. מה להחליף?" onClose={() => setSwap(null)}>
          <div class="sr-list">
            {spotsOf(shop.decorItem(swap)!.place).map((s) => {
              const d = shop.decorItem(rm.spots[s.id] ?? '');
              return d ? (
                <button key={s.id} class="btn secondary" onClick={() => { void putFurniture(s.id, swap); setSwap(null); speak(`${d.name} עבר למחסן, והוא עדיין שלך.`); }}>
                  <span class="ic">{d.icon}</span>
                  {d.name}
                </button>
              ) : null;
            })}
          </div>
        </Sheet>
      )}

      {spotSheet && (() => {
        const s = spotFor(spotSheet)!;
        const cur = rm.spots[spotSheet] ? shop.decorItem(rm.spots[spotSheet]!) : undefined;
        const stored = storedOf(rm, owned.value.decor, s.kind);
        return (
          <Sheet title={cur ? cur.name : 'מקום פנוי'} onClose={() => setSpotSheet(null)}>
            <div class="sr-list">
              {cur && (
                <button class="btn secondary" onClick={() => { void storeFurniture(spotSheet); setSpotSheet(null); }}>
                  <span class="ic">📦</span>
                  למחסן
                </button>
              )}
              {stored.map((d) => (
                <button key={d.id} class="btn secondary" onClick={() => { void putFurniture(spotSheet, d.id); setSpotSheet(null); }}>
                  <span class="ic">{d.icon}</span>
                  {cur ? `להחליף ב${d.name}` : `להניח: ${d.name}`}
                </button>
              ))}
              {!cur && stored.length === 0 && <span class="muted">אין במחסן פריטים שמתאימים למקום הזה.</span>}
            </div>
          </Sheet>
        );
      })()}
    </div>
  );
}
