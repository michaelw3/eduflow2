import type { AppEvent } from '@/core/data/types';
import { learnCatalog } from './catalog';
import type { Progress } from './engine/progress';
import { learnRules } from './engine/rules';

const DAY = 24 * 60 * 60 * 1000;
const WEEKS = 4;
/** One slow answer never counts as more than this much "learning time". */
const MAX_ANSWER_MS = 60_000;

export interface SkillStat {
  skillId: string;
  name: string;
  answers: number;
  accuracy: number | null;
  minutes: number;
  guessing: boolean;
}

export interface TopicStat {
  topicId: string;
  name: string;
  level: number | null;
  answers: number;
  accuracy: number | null;
  minutes: number;
  guessing: boolean;
  skills: SkillStat[];
}

export interface SubjectStat {
  subjectId: string;
  /** Average level of the topics the child has started (grade scale), or null before any answer. */
  level: number | null;
  /** Change over the last 4 weeks (null when there isn't enough history). */
  change: number | null;
  /** Level at the end of each of the last 4 weeks, oldest first (null = no data yet). */
  series: (number | null)[];
  minutesThisWeek: number;
  topics: TopicStat[];
  strong: string[];
  weak: string[];
}

interface Answer {
  skill: string;
  correct: boolean;
  unaided: boolean;
  guess: boolean;
  ms: number;
  level: number;
  ts: number;
}

const answersOf = (events: AppEvent[]): Answer[] =>
  events
    .filter((e) => e.type === 'learn.answer')
    .map((e) => ({ ...(e.data as Omit<Answer, 'ts'>), ts: e.ts }));

const share = (n: number, d: number) => (d ? n / d : null);
const minutes = (list: Answer[]) => Math.round(list.reduce((t, a) => t + Math.min(a.ms || 0, MAX_ANSWER_MS), 0) / 60000);
const isGuessing = (list: Answer[]) => {
  const g = list.filter((a) => a.guess).length;
  return g >= learnRules.guessing.parentMin && g / Math.max(1, list.length) >= learnRules.guessing.parentShare;
};

/** Everything the parent's subject screen shows, worked out from the child's progress and answer log. */
export function subjectStats(subjectId: string, progress: Progress | undefined, events: AppEvent[], now: number): SubjectStat {
  const all = answersOf(events);
  const topicIds = learnCatalog.topics(subjectId).filter((t) => learnCatalog.skills(t.id).length).map((t) => t.id);
  const topics: TopicStat[] = topicIds.map((topicId) => {
    const topic = learnCatalog.topic(topicId)!;
    const mine = all.filter((a) => learnCatalog.skill(a.skill)?.topic === topicId);
    const skills: SkillStat[] = learnCatalog
      .skills(topicId)
      .map((s) => {
        const sa = mine.filter((a) => a.skill === s.id);
        return { skillId: s.id, name: s.name, answers: sa.length, accuracy: share(sa.filter((a) => a.correct && a.unaided).length, sa.length), minutes: minutes(sa), guessing: isGuessing(sa) };
      })
      .filter((s) => s.answers > 0)
      // Weakest first, so the parent sees what needs help at the top.
      .sort((a, b) => (a.accuracy ?? 1) - (b.accuracy ?? 1));
    const st = progress?.topics[topicId];
    return {
      topicId,
      name: topic.name,
      level: st && st.answers > 0 ? st.level : null,
      answers: mine.length,
      accuracy: share(mine.filter((a) => a.correct && a.unaided).length, mine.length),
      minutes: minutes(mine),
      guessing: isGuessing(mine),
      skills
    };
  });
  const started = topics.filter((t) => t.level !== null);
  const level = started.length ? started.reduce((t, x) => t + x.level!, 0) / started.length : null;

  // Level at the end of each week: the topic's last answer level up to that moment, averaged over the topics started by then.
  const series: (number | null)[] = [];
  for (let w = WEEKS; w >= 1; w--) {
    const end = now - (w - 1) * 7 * DAY;
    const levels: number[] = [];
    for (const topicId of topicIds) {
      const last = all.filter((a) => learnCatalog.skill(a.skill)?.topic === topicId && a.ts <= end).sort((a, b) => b.ts - a.ts)[0];
      if (last) levels.push(last.level);
    }
    series.push(levels.length ? levels.reduce((t, x) => t + x, 0) / levels.length : null);
  }
  const first = series.find((v) => v !== null) ?? null;
  const last = series[series.length - 1];
  const change = first !== null && last !== null && series.filter((v) => v !== null).length > 1 ? last - first : null;

  const week = all.filter((a) => a.ts > now - 7 * DAY && learnCatalog.skill(a.skill)?.topic && topicIds.includes(learnCatalog.skill(a.skill)!.topic));
  const flat = topics.flatMap((t) => t.skills);
  return {
    subjectId,
    level,
    change,
    series,
    minutesThisWeek: minutes(week),
    topics,
    strong: flat.filter((s) => s.answers >= 8 && (s.accuracy ?? 0) >= 0.85).map((s) => s.name),
    weak: flat.filter((s) => s.answers >= 5 && (s.accuracy ?? 1) < 0.6).map((s) => s.name)
  };
}
