import { packKinds, type PackHeader } from '@/core/packs/packs';
import { PackError, color, isObj, num, obj, str, strList } from '@/core/packs/validate';
import type { AnswerMode, Skill, Subject, Topic } from './types';
import { generators } from './generators/registry';

/**
 * The "subject" pack kind: subjects, topics (Ministry of Education curriculum strands)
 * and skills. Values written "$name" are taken from the pack's "shared" block,
 * so many skills can reuse the same stories, hints and lines.
 */
const subjects = new Map<string, Subject>();
const topics = new Map<string, Topic>();
const skills = new Map<string, Skill>();
/** Widget ids skills ask for; checked against the widget registry by tests and at startup. */
export const requestedWidgets = new Set<string>();

function resolve(value: unknown, shared: Record<string, unknown>, where: string): unknown {
  if (typeof value === 'string' && value.startsWith('$')) {
    // "$name" or a dotted path into a shared object ("$byKind.round").
    let found: unknown = shared;
    for (const part of value.slice(1).split('.')) {
      if (!isObj(found) || !(part in found)) throw new PackError(where, `unknown shared value "${value}"`);
      found = found[part];
    }
    return resolve(found, shared, where);
  }
  if (Array.isArray(value)) return value.map((v) => resolve(v, shared, where));
  if (isObj(value)) return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, resolve(v, shared, where)]));
  return value;
}

function readSkill(raw: unknown, where: string, header: PackHeader, shared: Record<string, unknown>): Skill {
  const o = obj(resolve(raw, shared, where), where);
  const topicId = str(o, 'topic', where);
  const generator = str(o, 'generator', where);
  if (!generators.has(generator)) throw new PackError(where, `unknown generator "${generator}"`);
  const kindsRaw = obj(o.kinds, `${where}.kinds`);
  const kinds: Record<string, number> = {};
  for (const [k, w] of Object.entries(kindsRaw)) {
    if (typeof w !== 'number' || w < 0) throw new PackError(`${where}.kinds`, `"${k}" weight must be a number`);
    kinds[k] = w;
  }
  if (!Object.keys(kinds).length) throw new PackError(where, 'needs at least one question kind');
  const answer = str(o, 'answer', where) as AnswerMode;
  if (answer !== 'choice' && answer !== 'pad') throw new PackError(where, 'answer must be "choice" or "pad"');
  const learn = obj(o.learn, `${where}.learn`);
  const examples = learn.examples;
  if (!Array.isArray(examples) || examples.length < 3) throw new PackError(`${where}.learn`, 'needs at least 3 examples (so Learn varies)');
  const lines = obj(learn.lines, `${where}.learn.lines`);
  const hints = strList(o, 'hints', where);
  if (hints.length !== 4) throw new PackError(where, 'needs exactly 4 hints (nudge, picture, step, solution)');
  const hintsByKind: Record<string, [string, string, string, string]> = {};
  if (isObj(o.hintsByKind)) {
    for (const [k, list] of Object.entries(o.hintsByKind)) {
      if (!Array.isArray(list) || list.length !== 4 || !list.every((x) => typeof x === 'string')) throw new PackError(`${where}.hintsByKind.${k}`, 'needs exactly 4 hints');
      hintsByKind[k] = list as [string, string, string, string];
    }
  }
  const widget = str(learn, 'widget', `${where}.learn`);
  requestedWidgets.add(widget);
  return {
    id: str(o, 'id', where),
    topic: topicId,
    subject: '',
    name: str(o, 'name', where),
    grade: num(o, 'grade', where, { min: 0, max: 12 }),
    generator,
    params: obj(o.params, `${where}.params`),
    kinds,
    answer,
    learn: { widget, examples: examples as Record<string, number>[], lines: lines as Record<string, string> },
    hints: hints as [string, string, string, string],
    hintsByKind,
    mistakes: (isObj(o.mistakes) ? o.mistakes : {}) as Record<string, string>,
    pack: header.id
  };
}

packKinds.register('subject', {
  reset() {
    subjects.clear();
    topics.clear();
    skills.clear();
    requestedWidgets.clear();
  },
  load(raw, header) {
    const shared = isObj(raw.shared) ? raw.shared : {};
    for (const [i, s] of ((raw.subjects as unknown[]) ?? []).entries()) {
      const where = `${header.source} subjects[${i}]`;
      const o = obj(s, where);
      const id = str(o, 'id', where);
      subjects.set(id, { id, name: str(o, 'name', where), order: Number.isFinite(o.order) ? (o.order as number) : 100, color: color(o, 'color', where) });
    }
    for (const [i, t] of ((raw.topics as unknown[]) ?? []).entries()) {
      const where = `${header.source} topics[${i}]`;
      const o = obj(t, where);
      const id = str(o, 'id', where);
      const gates = Array.isArray(o.gates) ? o.gates.map((g, j) => {
        const go = obj(g, `${where}.gates[${j}]`);
        return { topic: str(go, 'topic', where), level: num(go, 'level', where) };
      }) : [];
      topics.set(id, {
        id,
        subject: str(o, 'subject', where),
        name: str(o, 'name', where),
        order: Number.isFinite(o.order) ? (o.order as number) : 100,
        from: num(o, 'from', where),
        to: num(o, 'to', where),
        gates,
        icon: str(o, 'icon', where, { optional: true }) || 'map'
      });
    }
    for (const [i, s] of ((raw.skills as unknown[]) ?? []).entries()) {
      const skill = readSkill(s, `${header.source} skills[${i}]`, header, shared);
      if (skills.has(skill.id)) throw new PackError(header.source, `skill "${skill.id}" is defined twice`);
      skills.set(skill.id, skill);
    }
  },
  finish() {
    for (const t of topics.values()) {
      if (!subjects.has(t.subject)) throw new PackError('subject packs', `topic "${t.id}" names unknown subject "${t.subject}"`);
      for (const g of t.gates) if (!topics.has(g.topic)) throw new PackError('subject packs', `topic "${t.id}" gate names unknown topic "${g.topic}"`);
    }
    for (const s of skills.values()) {
      const t = topics.get(s.topic);
      if (!t) throw new PackError('subject packs', `skill "${s.id}" names unknown topic "${s.topic}"`);
      s.subject = t.subject;
    }
  }
});

export const learnCatalog = {
  subjects: () => [...subjects.values()].sort((a, b) => a.order - b.order),
  subject: (id: string) => subjects.get(id),
  topics: (subjectId?: string) => [...topics.values()].filter((t) => !subjectId || t.subject === subjectId).sort((a, b) => a.order - b.order),
  topic: (id: string) => topics.get(id),
  skills: (topicId?: string) => [...skills.values()].filter((s) => !topicId || s.topic === topicId).sort((a, b) => a.grade - b.grade || a.id.localeCompare(b.id)),
  skill: (id: string) => skills.get(id),
  /** Highest grade the topic's content reaches (a topic with no skills has none yet). */
  contentTop(topicId: string): number | null {
    const list = this.skills(topicId);
    return list.length ? list[list.length - 1].grade : null;
  },
  contentBottom(topicId: string): number | null {
    const list = this.skills(topicId);
    return list.length ? list[0].grade : null;
  }
};
