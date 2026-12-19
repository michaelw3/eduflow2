import { useState } from 'preact/hooks';
import { learnCatalog } from '../catalog';
import { generators } from '../generators/registry';
import { widgets } from '../widgets/registry';

/** Development only (#/widgets): every skill's Learn picture, to check them by eye. */
export function WidgetGallery() {
  const [auto, setAuto] = useState(0);
  const seen = new Set<string>();
  const skills = learnCatalog.skills().filter((s) => {
    const k = s.id;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
  return (
    <div style={{ height: '100%', overflow: 'auto', padding: '12px', display: 'grid', gap: '12px', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', alignItems: 'start' }}>
      <button class="btn" onClick={() => setAuto((a) => a + 1)}>step all ({auto})</button>
      {skills.map((s) => {
        const W = widgets.require(s.learn.widget);
        const e = generators.require(s.generator).example(s, s.learn.examples[0]);
        return (
          <div class="card stack" key={s.id} style={{ alignItems: 'center' }}>
            <div class="small">{s.id} · {e.expr}</div>
            <W.component vars={e.vars} mode="learn" auto={auto} />
            <W.component vars={e.vars} mode="show" />
          </div>
        );
      })}
    </div>
  );
}
