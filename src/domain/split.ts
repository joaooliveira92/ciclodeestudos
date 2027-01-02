/**
 * How each subject of the cycle should divide its time between theory and questions in the study phase, and how
 * it did lately. A session saved without question counts was theory; one with them was question practice.
 * Nothing about it is stored.
 */
import type { AppState, StudyPhase } from '../db/types';
import { isActive } from './calc';
import { addDays } from './calendar';
import { MIN_PASS_SAMPLE } from './analytics';
import { mockResults } from './mock';
import { sessionResults, type PracticeResult } from './practice';
import { inTaper } from './phase';
import { isQueued } from './plan';
import { accuracy, daysBetween } from './questions';
import { datedPasses, periodSummary } from './stats';
import type { SprintSignal } from './sprint';

/** The theory share, in percent, of a subject just started and of one whose reading is done. */
export const THEORY_FIRST = 70;
export const THEORY_LAST = 30;
/** The days over which the share goes from one to the other; lessons read can halve them. */
export const AGE_DAYS = 120;
/** The most theory a sprint to the exam takes. */
export const SPRINT_THEORY_CAP = 30;
/** How far back the actual split looks. */
export const SPLIT_DAYS = 30;
/** Theory points given back to a subject whose accuracy stalls below its target. */
export const REVIEW_BOOST = 10;
/** The window whose accuracy is compared with the one before it. */
export const TREND_DAYS = 30;
/** The most weak topics named at once. */
const WEAK_SHOWN = 3;
/** Points of theory share either side of the target that still count as on it. */
const TOLERANCE = 5;

export interface Split {
  /** The theory share to aim for, in whole percent; the rest is questions. */
  target: number;
  /** The theory share of the sessions of the last days; null without any. */
  actual: number | null;
  /** The mode that is behind, and so the one to study next. */
  behind: 'theory' | 'questions' | null;
  /** Present when accuracy stalled and theory was given back; `weak` names the topics to review. */
  review?: { weak: string[] };
}

/** `progress` is how far the subject got, from 0 to 1; `taper` is the last days of a sprint, with no new theory. */
export function theoryTarget(progress: number, phase: StudyPhase, taper = false) {
  if (taper) return 0;
  const share = Math.round(THEORY_FIRST - (THEORY_FIRST - THEORY_LAST) * Math.min(1, Math.max(0, progress)));
  return phase === 'post' ? Math.min(share, SPRINT_THEORY_CAP) : share;
}

type Read = Pick<AppState, 'subjects' | 'profile' | 'progress' | 'activities' | 'questions' | 'mockExams' | 'config'>;

/**
 * Whether the last days' accuracy is below the subject's target and no better than in the days before, and on
 * which topics. Both windows need enough answers to say anything.
 */
function stalled(subject: AppState['subjects'][number], { questions, config }: Read, results: PracticeResult[], today: string) {
  const topics = questions.filter((t) => t.subject_id === subject.id);
  const { dated } = datedPasses(topics, config.review_gaps, results.filter((r) => r.subjectId === subject.id));
  const from = addDays(today, 1 - TREND_DAYS);
  const recent = periodSummary(dated, from, today);
  const before = periodSummary(dated, addDays(from, -TREND_DAYS), addDays(from, -1));
  const goal = subject.accuracy_target ?? config.accuracy_target;
  if (recent.total < MIN_PASS_SAMPLE || before.total < MIN_PASS_SAMPLE) return null;
  if (recent.accuracy! > before.accuracy! || recent.accuracy! * 100 >= goal) return null;

  const weak = topics.flatMap((topic) => {
    const own = datedPasses([topic], config.review_gaps, results.filter((r) => r.topicId === topic.id));
    const { total, correct } = periodSummary(own.dated, from, today);
    const ratio = accuracy(correct, total);
    return total >= MIN_PASS_SAMPLE && ratio! * 100 < (topic.accuracy_target ?? goal) ? [{ name: topic.topic, ratio: ratio! }] : [];
  });
  return { weak: weak.sort((a, b) => a.ratio - b.ratio).slice(0, WEAK_SHOWN).map((t) => t.name) };
}

/** By subject id; the ones queued by the progressive plan are left out. */
export function studySplits(state: Read, today: string, signals?: Map<number, SprintSignal>): Map<number, Split> {
  const { subjects, profile, progress, activities, questions, mockExams } = state;
  const { plan_start: start, exam_date: exam, study_phase: phase } = profile;
  const splits = new Map<number, Split>();
  const taper = inTaper(phase, exam, today);
  const lessons = new Map(progress.map((p) => [p.subject_id, p]));

  const results = [...sessionResults(activities, questions), ...mockResults(mockExams)];
  const from = addDays(today, 1 - SPLIT_DAYS);
  const minutes = new Map<number, { theory: number; all: number }>();
  // `activities` come ordered by date.
  const since = new Map<number, string>();
  for (const a of activities) {
    if (!since.has(a.subject_id)) since.set(a.subject_id, a.date);
    if (a.date < from || a.date > today) continue;
    const sum = minutes.get(a.subject_id) ?? { theory: 0, all: 0 };
    // 0 of 0 answered nothing, so it was not practice either.
    if (!a.questions_total) sum.theory += a.minutes;
    sum.all += a.minutes;
    minutes.set(a.subject_id, sum);
  }

  for (const subject of subjects) {
    if (!isActive(subject) || isQueued(subject, start)) continue;
    const { total_lessons: total, current_lesson: done } = lessons.get(subject.id) ?? { total_lessons: null, current_lesson: 0 };
    // Its own age moves it, never the plan's. Without a plan, its first session says when it started.
    const first = subject.activated_on ?? since.get(subject.id) ?? today;
    const lived = daysBetween(first, today);
    const age = (subject.activated_on ? subject.active_days + lived : Math.max(subject.active_days, lived)) / AGE_DAYS;
    // Lessons read can take it further, up to twice as fast: a subject just started stays at the first share.
    const reached = total ? Math.max(age, Math.min(done / total, age * 2)) : age;
    // A subject kept in maintenance has no theory left to take up.
    let target = theoryTarget(reached, phase, taper || !!signals?.get(subject.id)?.maintenance);
    // A sprint holds theory low whatever the accuracy.
    const review = phase === 'pre' ? stalled(subject, state, results, today) : null;
    if (review) target = Math.min(THEORY_FIRST, target + REVIEW_BOOST);
    const sum = minutes.get(subject.id);
    const actual = sum ? Math.round((sum.theory * 100) / sum.all) : null;
    const behind = actual === null || Math.abs(actual - target) <= TOLERANCE ? null : actual < target ? 'theory' : 'questions';
    splits.set(subject.id, { target, actual, behind, ...(review && { review }) });
  }
  return splits;
}
