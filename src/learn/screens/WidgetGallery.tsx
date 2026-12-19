import { useState } from 'preact/hooks';
import { learnCatalog } from '../catalog';
import { generators } from '../generators/registry';
import { seeded } from '../generators/random';
import { widgets } from '../widgets/registry';
import { figures } from '../figures';
import { Expression } from './Expression';
import { MathText } from './MathText';

/**
 * Development only. #/widgets/<topic>: every skill's Learn picture. #/widgets-q/<topic>: one question of every kind
 * with its figure and hint picture. Both exist to check the pictures by eye.
 */
export function WidgetGallery({ path }: { path?: string[] }) {
  const [auto, setAuto] = useState(0);
  const topic = path?.[0];
  const skills = learnCatalog.skills().filter((s) => !topic || s.topic === topic);
  return (
    <div style={{ height: '100%', overflow: 'auto', padding: '12px', display: 'grid', gap: '12px', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', alignItems: 'start' }}>
      <button class="btn" onClick={() => setAuto((a) => a + 1)}>step all ({auto})</button>
      {skills.map((s) => {
        const W = widgets.require(s.learn.widget);
        const e = generators.require(s.generator).example(s, s.learn.examples[0]);
        return (
          <div class="card stack" key={s.id} style={{ alignItems: 'center' }}>
            <div class="small">{s.id} · {e.expr || e.prompt}</div>
            <W.component vars={e.vars} mode="learn" auto={auto} />
            <W.component vars={e.vars} mode="show" />
          </div>
        );
      })}
    </div>
  );
}

export function QuestionGallery({ path }: { path?: string[] }) {
  const topic = path?.[0];
  const rand = seeded(4);
  const items = learnCatalog.skills().filter((s) => !topic || s.topic === topic).flatMap((s) =>
    Object.keys(s.kinds).map((k) => ({ s, q: generators.require(s.generator).make(s, k, { rand, seen: () => false, nearSeen: () => false }) }))
  );
  return (
    <div style={{ height: '100%', overflow: 'auto', padding: '12px', display: 'grid', gap: '12px', gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))', alignItems: 'start' }}>
      {items.map(({ s, q }, i) => {
        if (!q) return null;
        const F = q.figure ? figures.get(q.figure.type) : undefined;
        const W = widgets.get(q.widget ?? s.learn.widget);
        return (
          <div class="card stack" key={i} style={{ alignItems: 'center' }}>
            <div class="small">{s.id} / {q.kind} → {q.answer}</div>
            {F && <div class="q-figure"><F figure={q.figure!} /></div>}
            {q.prompt && <div class="lesson-prompt"><MathText text={q.prompt} /></div>}
            {q.expr && <Expression expr={q.expr} />}
            {q.options && <div class="small" dir="ltr">{q.options.map((o) => <span key={o} style={{ margin: '0 6px' }}><MathText text={o} /></span>)}</div>}
            {W && <W.component vars={q.vars} mode="show" />}
          </div>
        );
      })}
    </div>
  );
}
