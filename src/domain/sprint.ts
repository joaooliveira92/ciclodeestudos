/**
 * What the post-notice phase reads in place of the review schedule: how much of each subject is left to cover and
 * how its recent questions went. Only results up to yesterday count, so a block keeps its size through the day.
 * Nothing about it is stored.
 */
import type { AppState, Results } from '../db/types';
import { MIN_PASS_SAMPLE } from './analytics';
import { isActive } from './calc';
import { addDays } from './calendar';
import { mockResults } from './mock';
import { TAPER_DAYS, daysToExam } from './phase';
import { sessionResults } from './practice';
import { accuracy } from './questions';

/** How far back accuracy is judged. */
export const RECENT_DAYS = 30;
const WEAK_BOOST = 1.3;
const STRONG_CUT = 0.9;
/** The most weak topics pointed out at once. */
const WEAK_SHOWN = 3;
/** The weeks over which the pace of coverage is averaged. */
const PACE_WEEKS = 4;

export interface WeakTopic {
  id: number;
  topic: string;
  accuracy: number;
}

export interface SprintSignal {
  /** What the emphasis is multiplied by. */
  factor: number;
  /** Nothing is left to cover, so the subject takes a short slot of questions and error review. */
  maintenance: boolean;
  /** The subject as a whole is below its target. */
  weakSubject: boolean;
  /** Topics never studied. */
  uncovered: number;
  /** Topics below their target, the weakest first. */
  weak: WeakTopic[];
}

type Read = Pick<AppState, 'subjects' | 'config' | 'progress' | 'questions' | 'activities' | 'mockExams'>;

const add = <K>(sums: Map<K, Results>, key: K, { total, correct }: Results) => {
  const sum = sums.get(key) ?? { total: 0, correct: 0 };
  sums.set(key, { total: sum.total + total, correct: sum.correct + correct });
};

/** Topics studied before `today`: by a first study or by any result, on a pass or in a session. */
function coveredTopics({ questions, activities }: Pick<AppState, 'questions' | 'activities'>, today: string) {
  const covered = new Set(sessionResults(activities, questions).flatMap((r) => (r.topicId !== null && r.date < today ? [r.topicId] : [])));
  for (const { id, rounds } of questions) {
    const first = rounds[0].date;
    if ((first !== null && first < today) || rounds.some((r) => r.total !== null && (r.date === null || r.date < today))) covered.add(id);
  }
  return covered;
}

/** By subject id, for every named subject. */
export function sprintSignals(state: Read, today: string): Map<number, SprintSignal> {
  const { subjects, config, progress, questions, activities, mockExams } = state;
  const from = addDays(today, -RECENT_DAYS);
  const recent = (date: string | null) => date !== null && date >= from && date < today;

  const byTopic = new Map<number, Results>();
  // Results that name no topic count for their subject alone.
  const loose = new Map<number | null, Results>();
  for (const { id, rounds } of questions) {
    for (const { date, total, correct } of rounds) if (total !== null && recent(date)) add(byTopic, id, { total, correct: correct! });
  }
  for (const result of [...sessionResults(activities, questions), ...mockResults(mockExams)]) {
    if (!recent(result.date)) continue;
    if (result.topicId !== null) add(byTopic, result.topicId, result);
    else add(loose, result.subjectId, result);
  }

  const covered = coveredTopics(state, today);
  const lessons = new Map(progress.map((p) => [p.subject_id, p]));

  return new Map(
    subjects.filter(isActive).map((subject) => {
      const topics = questions.filter((t) => t.subject_id === subject.id);
      const target = subject.accuracy_target ?? config.accuracy_target;
      const sum = { ...(loose.get(subject.id) ?? { total: 0, correct: 0 }) };
      const weak: WeakTopic[] = [];
      for (const topic of topics) {
        const own = byTopic.get(topic.id);
        if (!own) continue;
        sum.total += own.total;
        sum.correct += own.correct;
        const ratio = accuracy(own.correct, own.total);
        if (own.total >= MIN_PASS_SAMPLE && ratio! * 100 < (topic.accuracy_target ?? target)) {
          weak.push({ id: topic.id, topic: topic.topic, accuracy: ratio! });
        }
      }

      const uncovered = topics.filter((t) => !covered.has(t.id)).length;
      const { total_lessons: total, current_lesson: done } = lessons.get(subject.id) ?? { total_lessons: null, current_lesson: 0 };
      // The share still to cover. Only a lesson total says how long the syllabus is: the topics registered may be
      // just the ones studied so far, so without one they can raise the share but not take it below the middle,
      // which weighs nothing either way. With one, whichever says more is left counts.
      const byTopics = topics.length ? uncovered / topics.length : null;
      const share = total ? Math.max(byTopics ?? 0, 1 - Math.min(1, done / total)) : byTopics === null ? null : Math.max(byTopics, 0.5);
      const measured = sum.total >= MIN_PASS_SAMPLE;
      const weakSubject = measured && (sum.correct * 100) / sum.total < target;

      const signal: SprintSignal = {
        factor: (share === null ? 1 : 0.5 + share) * (!measured ? 1 : weakSubject ? WEAK_BOOST : STRONG_CUT),
        maintenance: share === 0,
        weakSubject,
        uncovered,
        weak: weak.sort((a, b) => a.accuracy - b.accuracy).slice(0, WEAK_SHOWN),
      };
      return [subject.id, signal];
    }),
  );
}

export interface CoveragePace {
  uncovered: number;
  /** Topics a week to cover them all before the final review; null once it has begun. */
  needed: number | null;
  /** Topics a week first studied lately. */
  done: number;
}

/** Null without an exam ahead or with nothing left to cover. */
export function coveragePace(
  state: Pick<AppState, 'subjects' | 'questions' | 'activities' | 'profile'>,
  today: string,
): CoveragePace | null {
  const left = daysToExam(state.profile.exam_date, today);
  if (left === null) return null;
  const named = new Set(state.subjects.filter(isActive).map((s) => s.id));
  const topics = state.questions.filter((t) => named.has(t.subject_id!));
  const covered = coveredTopics(state, today);
  const uncovered = topics.filter((t) => !covered.has(t.id)).length;
  if (uncovered === 0) return null;

  const weeks = (left - TAPER_DAYS) / 7;
  const from = addDays(today, -7 * PACE_WEEKS);
  const studied = topics.filter((t) => t.rounds[0].date !== null && t.rounds[0].date >= from && t.rounds[0].date < today).length;
  return {
    uncovered,
    needed: weeks > 0 ? Math.ceil(uncovered / Math.max(1, weeks)) : null,
    done: Math.round((studied * 10) / PACE_WEEKS) / 10,
  };
}
