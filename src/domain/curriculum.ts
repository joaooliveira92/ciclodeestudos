/** Reading the catalog: its order, its search, and what removing a part of it would touch. */
import type { AppState, CatalogSubject, CatalogTopic, Curriculum, ExamArea, QuestionTopic } from '../db/types';
import { normalize } from './catalog';

/** The subjects of an area, in its order, with how it examines each. */
export function areaSubjects({ links, subjects }: Curriculum, areaId: number) {
  const byId = new Map(subjects.map((s) => [s.id, s]));
  return links.filter((l) => l.area_id === areaId).map((link) => ({ link, subject: byId.get(link.subject_id)! }));
}

/** The topics of a subject, each with its subtopics, in order. */
export function topicTree(topics: CatalogTopic[], subjectId: number) {
  const own = topics.filter((t) => t.subject_id === subjectId);
  return own.filter((t) => t.parent_topic_id === null).map((topic) => ({ topic, children: own.filter((t) => t.parent_topic_id === topic.id) }));
}

/**
 * The ledger with each subject's topics in the order of its syllabus, subtopics after their topic. A subject
 * keeps the places it holds among the others, so the ledger doesn't regroup.
 */
export function inSyllabusOrder(questions: QuestionTopic[]) {
  const byOrder = (a: QuestionTopic, b: QuestionTopic) => a.sort_order - b.sort_order || a.id - b.id;
  const groups = new Map<number | null, QuestionTopic[]>();
  for (const topic of questions) {
    const group = groups.get(topic.subject_id);
    if (group) group.push(topic);
    else groups.set(topic.subject_id, [topic]);
  }
  for (const [subjectId, group] of groups) {
    const ids = new Set(group.map((t) => t.id));
    const top = group.filter((t) => t.parent_topic_id === null || !ids.has(t.parent_topic_id)).sort(byOrder);
    groups.set(subjectId, top.flatMap((t) => [t, ...group.filter((c) => c.parent_topic_id === t.id).sort(byOrder)]));
  }
  const taken = new Map<number | null, number>();
  return questions.map(({ subject_id }) => {
    const at = taken.get(subject_id) ?? 0;
    taken.set(subject_id, at + 1);
    return groups.get(subject_id)![at];
  });
}

const words = (query: string) => normalize(query).split(' ').filter(Boolean);
export const matches = (text: string, query: string) => words(query).every((word) => normalize(text).includes(word));

const subjectMatches = (catalog: Curriculum, subject: CatalogSubject, query: string) =>
  matches(`${subject.name} ${subject.short_name}`, query) ||
  catalog.topics.some((t) => t.subject_id === subject.id && matches(t.title, query));

/** An area is found by its name, or by a subject or topic in it. */
export const searchAreas = (catalog: Curriculum, query: string): ExamArea[] =>
  catalog.areas.filter((a) => matches(a.name, query) || areaSubjects(catalog, a.id).some((s) => subjectMatches(catalog, s.subject, query)));

export const searchSubjects = (catalog: Curriculum, subjects: CatalogSubject[], query: string) =>
  subjects.filter((s) => subjectMatches(catalog, s, query));

/** A topic is shown when it, its parent or one of its subtopics is found; all of them when the subject is. */
export function searchTopics(catalog: Curriculum, subject: CatalogSubject, query: string) {
  const tree = topicTree(catalog.topics, subject.id);
  const found = tree.flatMap(({ topic, children }) => {
    if (matches(topic.title, query)) return [{ topic, children }];
    const kept = children.filter((c) => matches(c.title, query));
    return kept.length ? [{ topic, children: kept }] : [];
  });
  return found.length === 0 && matches(`${subject.name} ${subject.short_name}`, query) ? tree : found;
}

type Records = Pick<AppState, 'progress' | 'studyLog' | 'activities' | 'mockExams' | 'questions'>;

export interface Impact {
  minutes: number;
  activities: number;
  /** Studies and reviews with results on its topics. */
  passes: number;
  mocks: number;
  /** Subjects with lessons or page progress recorded. */
  progress: number;
}

const passes = (topic: QuestionTopic) => topic.rounds.filter((r) => r.date !== null || r.total !== null).length;

export function subjectImpact(state: Records, ids: number[]): Impact {
  const of = new Set(ids);
  const progress = state.progress.filter((p) => of.has(p.subject_id));
  return {
    minutes: Math.max(
      progress.reduce((sum, p) => sum + p.studied_minutes, 0),
      state.studyLog.filter((e) => of.has(e.subject_id)).reduce((sum, e) => sum + e.minutes, 0),
    ),
    activities: state.activities.filter((a) => of.has(a.subject_id)).length,
    passes: state.questions.filter((t) => of.has(t.subject_id!)).reduce((sum, t) => sum + passes(t), 0),
    mocks: state.mockExams.flatMap((e) => e.results).filter((r) => of.has(r.subject_id!)).length,
    progress: progress.filter((p) => p.current_lesson > 0 || p.total_lessons !== null || p.page_start !== null || p.question_start !== null).length,
  };
}

export function topicImpact(state: Records, ids: number[]): Impact {
  const of = new Set(ids);
  return {
    minutes: state.activities.filter((a) => of.has(a.topic_id!)).reduce((sum, a) => sum + a.minutes, 0),
    activities: state.activities.filter((a) => of.has(a.topic_id!)).length,
    passes: state.questions.filter((t) => of.has(t.id)).reduce((sum, t) => sum + passes(t), 0),
    mocks: 0,
    progress: 0,
  };
}

export const hasImpact = (impact: Impact) => Object.values(impact).some((n) => n > 0);
