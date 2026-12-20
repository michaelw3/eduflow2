import { packKinds } from '@/core/packs/packs';
import { PackError, num, obj, str } from '@/core/packs/validate';
import { autoRules } from './autoRules';
import type { Repeat, TaskTemplate } from './types';

const templates = new Map<string, TaskTemplate>();
const REPEATS: Repeat[] = ['once', 'daily', 'weekdays'];

packKinds.register('tasks', {
  reset() {
    templates.clear();
  },
  load(raw, header) {
    const list = raw.templates ?? [];
    if (!Array.isArray(list)) throw new PackError(header.source, '"templates" must be a list');
    list.forEach((t, i) => {
      const where = `${header.source} templates[${i}]`;
      const o = obj(t, where);
      const reward = obj(o.reward, `${where}.reward`);
      const repeat = str(o, 'repeat', where) as Repeat;
      if (!REPEATS.includes(repeat)) throw new PackError(where, `repeat must be one of ${REPEATS.join(', ')}`);
      const id = str(o, 'id', where);
      templates.set(id, {
        id,
        title: str(o, 'title', where),
        icon: str(o, 'icon', where),
        repeat,
        verify: str(o, 'verify', where),
        reward: {
          coins: num(reward, 'coins', where, { min: 0, max: 100 }),
          tickets: num(reward, 'tickets', where, { min: 0, max: 20 }),
          agorot: num(reward, 'agorot', where, { min: 0, max: 100000 })
        },
        order: Number.isFinite(o.order) ? num(o, 'order', where) : 100
      });
    });
  },
  finish() {
    for (const t of templates.values()) if (t.verify !== 'parent' && !autoRules.has(t.verify)) throw new PackError('tasks packs', `template "${t.id}" uses an unknown checking rule "${t.verify}"`);
  }
});

export const taskTemplates = (): TaskTemplate[] => [...templates.values()].sort((a, b) => a.order - b.order || a.id.localeCompare(b.id));
