import { useEffect, useState } from 'preact/hooks';
import { go } from '@/app/router';
import { audioOf, children, setChildAudio } from '@/app/state';
import { childPanels } from '@/app/sections';
import { Companion } from '@/companion/Companion';
import { speak } from '@/core/audio/voice';
import type { Child } from '@/core/data/types';
import { gradeName } from '@/i18n/text';
import { parentChildId, refreshTasks, waitingByChild } from '@/tasks/service';
import { Chips, Toggle } from '@/ui/controls';
import { Icon } from '@/ui/icons';
import { world } from '@/world/catalog';
import { EditChild } from './EditChild';

/** Last panel: profile, companion, sound and voice, remove. Registered here so every child panel lives in one list. */
function ChildSettings({ child }: { child: Child }) {
  const [edit, setEdit] = useState(false);
  const audio = audioOf(child);
  const c = world.creature(child.companionId);
  return (
    <div class="stack" style={{ gap: '12px' }}>
      <section class="card stack">
        <h2 class="title" style={{ fontSize: '18px' }}>פרופיל</h2>
        <div class="row" style={{ gap: '12px' }}>
          {c ? <Companion creature={c} mood="idle" size={56} still /> : <Icon name="user" size={36} />}
          <div class="grow">
            <div style={{ fontWeight: 700 }}>{child.name}</div>
            <div class="small muted">גיל {child.age} · {gradeName(child.grade)}{c ? ` · ${c.name}` : ''}</div>
          </div>
          <button class="btn secondary small" onClick={() => setEdit(true)}>עריכה</button>
        </div>
      </section>
      <section class="card stack">
        <h2 class="title" style={{ fontSize: '18px' }}>צליל וקול</h2>
        <div class="row between">
          <span>צלילים</span>
          <Toggle label="צלילים" checked={audio.sound} onChange={(v) => void setChildAudio(child.id, { sound: v })} />
        </div>
        <div class="row between">
          <span>הקראה בקול</span>
          <Toggle label="הקראה בקול" checked={audio.voice} onChange={(v) => void setChildAudio(child.id, { voice: v })} />
        </div>
        <div class="field">
          <label>מהירות הקול</label>
          <Chips label="מהירות" options={[0.8, 1, 1.15]} value={audio.rate} render={(r) => (r < 1 ? 'איטי' : r > 1 ? 'מהיר' : 'רגיל')} onChange={(r) => void setChildAudio(child.id, { rate: r })} />
        </div>
        <button class="btn secondary" onClick={() => void speak('שלום! ככה אני נשמע. שבע ועוד חמש שווה שתים עשרה.')}>
          <Icon name="soundOn" size={20} /> בדיקת קול
        </button>
        <p class="hint">אם אין קול בעברית: בהגדרות המכשיר, תחת "המרת טקסט לדיבור", מתקינים את חבילת השפה עברית.</p>
      </section>
      {edit && <EditChild child={child} onClose={() => setEdit(false)} />}
    </div>
  );
}

/** One child: everything that belongs to them, in sections (learning, tasks, settings). Route: /parent/child/<id>[/<section>]. */
export function ParentChild({ id, section }: { id: string; section?: string }) {
  const child = children.value.find((k) => k.id === id);
  useEffect(() => {
    if (!child) return;
    parentChildId.value = child.id;
    void refreshTasks(child.id);
  }, [child?.id]);
  if (!child) {
    go('/parent');
    return null;
  }
  const panels = [...childPanels.ids().map((id) => { const p = childPanels.require(id); return { id, label: p.label, order: p.order, Comp: p.component }; }), { id: 'settings', label: 'הגדרות', order: 90, Comp: ChildSettings }].sort((a, b) => a.order - b.order);
  const current = panels.find((p) => p.id === section) ?? panels[0];
  const c = world.creature(child.companionId);
  const waiting = waitingByChild.value[child.id] ?? 0;
  return (
    <div class="stack" style={{ gap: '12px', maxWidth: '760px', width: '100%', alignSelf: 'center' }}>
      <div class="row" style={{ gap: '8px' }}>
        <button class="btn secondary small" onClick={() => go('/parent')}>
          <Icon name="back" size={18} /> חזרה
        </button>
        {c && <Companion creature={c} mood="idle" size={40} still />}
        <h1 class="big-title">{child.name}</h1>
      </div>
      <div class="row tabs" role="tablist" style={{ gap: '6px' }}>
        {panels.map((p) => (
          <button key={p.id} role="tab" class="chip" aria-pressed={p.id === current.id} style={{ flex: 1 }} onClick={() => go(`/parent/child/${child.id}/${p.id}`)}>
            {p.label}
            {p.id === 'tasks' && waiting > 0 && <span class="pill warn" style={{ marginInlineStart: '6px' }}>{waiting}</span>}
          </button>
        ))}
      </div>
      <current.Comp child={child} />
    </div>
  );
}
