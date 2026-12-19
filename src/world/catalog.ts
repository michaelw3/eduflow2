import { packKinds, type PackHeader } from '@/core/packs/packs';
import { PackError, bool, color, isObj, num, obj, str, strList } from '@/core/packs/validate';
import type { Creature, CreatureLines, CreatureShape } from './types';

const SHAPES: CreatureShape[] = ['round', 'tall', 'blob', 'boxy', 'owl'];
const LINE_KINDS: (keyof CreatureLines)[] = ['greet', 'tap', 'sleepy', 'pick', 'cheer', 'comfort'];

const creatures = new Map<string, Creature>();

function readCreature(raw: unknown, where: string, header: PackHeader, base?: Creature): Creature {
  const o = obj(raw, where);
  // A later pack may override part of an existing creature (same id): merge, then validate the result.
  if (base) {
    const rig = { ...base.rig, ...(isObj(o.rig) ? o.rig : {}) };
    rig.colors = { ...base.rig.colors, ...(isObj(o.rig) && isObj(o.rig.colors) ? o.rig.colors : {}) };
    const lines = { ...base.lines, ...(isObj(o.lines) ? o.lines : {}) };
    return readCreature({ ...base, ...o, rig, lines }, where, header);
  }
  const rigRaw = obj(o.rig, `${where}.rig`);
  const colorsRaw = obj(rigRaw.colors, `${where}.rig.colors`);
  const shape = str(rigRaw, 'shape', `${where}.rig`) as CreatureShape;
  if (!SHAPES.includes(shape)) throw new PackError(`${where}.rig`, `shape must be one of ${SHAPES.join(', ')}`);
  const linesRaw = obj(o.lines, `${where}.lines`);
  const lines = {} as CreatureLines;
  for (const k of LINE_KINDS) lines[k] = strList(linesRaw, k, `${where}.lines`, { nonEmpty: true });
  const pronoun = str(o, 'pronoun', where);
  if (pronoun !== 'm' && pronoun !== 'f') throw new PackError(where, 'pronoun must be "m" or "f"');
  return {
    id: str(o, 'id', where),
    name: str(o, 'name', where),
    species: str(o, 'species', where),
    pronoun,
    starter: bool(o, 'starter', where, false),
    order: Number.isFinite(o.order) ? num(o, 'order', where) : 100,
    blurb: str(o, 'blurb', where),
    strengths: strList(o, 'strengths', where, { optional: true }),
    favoriteFood: str(o, 'favoriteFood', where, { optional: true }),
    rig: {
      renderer: str(rigRaw, 'renderer', `${where}.rig`),
      shape,
      colors: {
        body: color(colorsRaw, 'body', `${where}.rig.colors`),
        belly: color(colorsRaw, 'belly', `${where}.rig.colors`),
        accent: color(colorsRaw, 'accent', `${where}.rig.colors`),
        detail: color(colorsRaw, 'detail', `${where}.rig.colors`)
      },
      parts: strList(rigRaw, 'parts', `${where}.rig`, { optional: true }),
      riveFile: typeof rigRaw.riveFile === 'string' ? rigRaw.riveFile : undefined
    },
    lines,
    pack: header.id
  };
}

packKinds.register('world', {
  reset() {
    creatures.clear();
  },
  load(raw, header) {
    const list = raw.creatures ?? [];
    if (!Array.isArray(list)) throw new PackError(header.source, '"creatures" must be a list');
    list.forEach((c, i) => {
      const where = `${header.source} creatures[${i}]`;
      const id = str(obj(c, where), 'id', where);
      creatures.set(id, readCreature(c, where, header, creatures.get(id)));
    });
  },
  finish() {
    if (![...creatures.values()].some((c) => c.starter)) throw new PackError('world packs', 'at least one creature must be a starter');
  }
});

export const world = {
  creatures(): Creature[] {
    return [...creatures.values()].sort((a, b) => a.order - b.order || a.id.localeCompare(b.id));
  },
  starters(): Creature[] {
    return this.creatures().filter((c) => c.starter);
  },
  creature(id: string): Creature | undefined {
    return creatures.get(id);
  }
};
