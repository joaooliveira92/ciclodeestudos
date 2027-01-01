/**
 * How each subject of the cycle should divide its time between theory and questions in the study phase, and how
 * it did lately. A session saved without question counts was theory; one with them was question practice.
 * Nothing about it is stored.
 */
import type { AppState, StudyPhase } from '../db/types';
import { isActive } from './calc';
import { addDays } from './calendar';
import { inTaper } from './phase';
import { isQueued } from './plan';
import { daysBetween } from './questions';
import type { SprintSignal } from './sprint';

/** The theory share, in percent, of a subject just started and of one whose reading is done. */
export const THEORY_FIRST = 70;
export const THEORY_LAST = 30;
/** With no lessons counted, the days over which the share goes from one to the other. */
export const AGE_DAYS = 120;
/** The most theory a sprint to the exam takes. */
export const SPRINT_THEORY_CAP = 30;
/** How far back the actual split looks. */
export const SPLIT_DAYS = 30;
/** Points of theory share either side of the target that still count as on it. */
const TOLERANCE = 5;

export interface Split {
  /** The theory share to aim for, in whole percent; the rest is questions. */
  target: number;
  /** The theory share of the sessions of the last days; null without any. */
  actual: number | null;
  /** The mode that is behind, and so the one to study next. */
  behind: 'theory' | 'questions' | null;
}

/** `progress` is how far the subject got, from 0 to 1; `taper` is the last days of a sprint, with no new theory. */
export function theoryTarget(progress: number, phase: StudyPhase, taper = false) {
  if (taper) return 0;
  const share = Math.round(THEORY_FIRST - (THEORY_FIRST - THEORY_LAST) * Math.min(1, Math.max(0, progress)));
  return phase === 'post' ? Math.min(share, SPRINT_THEORY_CAP) : share;
}

type Read = Pick<AppState, 'subjects' | 'profile' | 'progress' | 'activities'>;

/** By subject id; the ones queued by the progressive plan are left out. */
export function studySplits({ subjects, profile, progress, activities }: Read, today: string, signals?: Map<number, SprintSignal>): Map<number, Split> {
  const { plan_start: start, exam_date: exam, study_phase: phase } = profile;
  const splits = new Map<number, Split>();
  const taper = inTaper(phase, exam, today);
  const lessons = new Map(progress.map((p) => [p.subject_id, p]));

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
    // Lessons say how far it got; without them only its own age can, never the plan's.
    // Without a plan, only its first session says when it started.
    const first = subject.activated_on ?? since.get(subject.id) ?? today;
    const reached = total ? done / total : (subject.active_days + daysBetween(first, today)) / AGE_DAYS;
    // A subject kept in maintenance has no theory left to take up.
    const target = theoryTarget(reached, phase, taper || !!signals?.get(subject.id)?.maintenance);
    const sum = minutes.get(subject.id);
    const actual = sum ? Math.round((sum.theory * 100) / sum.all) : null;
    const behind = actual === null || Math.abs(actual - target) <= TOLERANCE ? null : actual < target ? 'theory' : 'questions';
    splits.set(subject.id, { target, actual, behind });
  }
  return splits;
}
