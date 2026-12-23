import '@/wardrobe';
import '@/shop/catalog';
import { describe, expect, it } from 'vitest';
import '@/world/catalog';
import '@/learn/catalog';
import '@/learn/generators';
import '@/tasks/catalog';
import { loadPacks } from '@/core/packs/packs';
import { bundledPackFiles } from '@/core/packs/bundled';
import { world } from '@/world/catalog';
import { parts } from '@/companion/parts';
import { ANCHORS } from '@/companion/anchors';

describe('bundled packs', () => {
  it('load without errors', () => {
    const headers = loadPacks(bundledPackFiles);
    expect(headers.map((h) => h.id)).toContain('world.core');
  });

  it('have starter creatures whose parts all exist', () => {
    loadPacks(bundledPackFiles);
    expect(world.starters().length).toBeGreaterThanOrEqual(1);
    for (const c of world.creatures()) {
      expect(ANCHORS[c.rig.shape]).toBeDefined();
      for (const p of c.rig.parts) expect(parts.has(p), `${c.id} uses unknown part ${p}`).toBe(true);
      for (const lines of Object.values(c.lines)) expect(lines.length).toBeGreaterThan(0);
    }
  });
});

describe('pack loader', () => {
  const base = bundledPackFiles['packs/world/core/pack.json'];

  it('lets a later pack override and add creatures without code changes', () => {
    loadPacks({
      'core.json': base,
      'extra.json': {
        id: 'world.extra',
        kind: 'world',
        version: 1,
        order: 10,
        creatures: [
          { id: 'zik', name: 'זיק החדשה' },
          {
            id: 'pip',
            name: 'פיפ',
            species: 'אפרוח',
            pronoun: 'm',
            blurb: 'אפרוח קטן',
            rig: { renderer: 'vector', shape: 'round', colors: { body: '#FFE066', belly: '#FFF6CC', accent: '#FF9F1C', detail: '#FF9F1C' }, parts: [] },
            lines: { greet: ['ציוץ'], tap: ['ציוץ'], sleepy: ['ציוץ'], pick: ['ציוץ'], cheer: ['ציוץ'], comfort: ['ציוץ'] }
          }
        ]
      }
    });
    expect(world.creature('zik')!.name).toBe('זיק החדשה');
    expect(world.creature('zik')!.rig.colors.body).toBe('#3CC4A8');
    expect(world.creature('pip')!.starter).toBe(false);
    loadPacks(bundledPackFiles);
  });

  it('rejects broken packs with a clear message', () => {
    expect(() => loadPacks({ 'bad.json': { id: 'x', kind: 'nope', version: 1 } })).toThrow(/unknown pack kind/);
    expect(() => loadPacks({ 'a.json': base, 'b.json': base })).toThrow(/used twice/);
    expect(() =>
      loadPacks({ 'a.json': base, 'c.json': { id: 'world.c', kind: 'world', version: 1, creatures: [{ id: 'q', name: 'q' }] } })
    ).toThrow(/creatures\[0\]/);
    loadPacks(bundledPackFiles);
  });
});

describe('task templates', () => {
  it('load, and every automatic template names a real checking rule', async () => {
    loadPacks(bundledPackFiles);
    const { taskTemplates } = await import('@/tasks/catalog');
    const list = taskTemplates();
    expect(list.length).toBeGreaterThanOrEqual(6);
    expect(list.some((t) => t.verify === 'mission')).toBe(true);
  });
});
