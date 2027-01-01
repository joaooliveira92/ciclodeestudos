/**
 * The study phase: long-horizon foundation (`pre`) or the sprint to a dated exam (`post`).
 * The phase is stored and changes only when the student confirms it; what is here says what each one asks of the
 * cycle, and what a switch would change.
 */
import type { AppState, Day, EmphasisChange, MockExam, StudentProfile, StudyPhase, Subject, SubjectProgress } from '../db/types';
import { MIN_PASS_SAMPLE } from './analytics';
import { isActive } from './calc';
import { addDays } from './calendar';
import { EMPHASIS_MAX, EMPHASIS_MIN } from './parse';
import { daysBetween } from './questions';

/** An exam closer than this many days calls for the post-notice phase. */
export const POST_DAYS = 100;
/** The last days before the exam, when no new theory is taken up. */
export const TAPER_DAYS = 14;
/** How often the sprint asks for a full mock exam. */
export const MOCK_EVERY_DAYS = 7;
/** The most hours a day the foundation plans: what can be sustained for years. */
export const PRE_DAILY_CAP = 8;
/** The foundation keeps every subject close to the others. */
export const PRE_EMPHASIS_MIN = 0.75;
export const PRE_EMPHASIS_MAX = 1.5;
/** A week this many percent above the ones before it is a sudden jump. */
export const SPIKE_PERCENT = 30;
/** Below this weekly average, in minutes, a jump says nothing. */
const SPIKE_FLOOR = 180;

/** Days to the exam, 0 on the day itself; null without a date or once it passed. */
export const daysToExam = (examDate: string | null, today: string) =>
  examDate === null || examDate < today ? null : daysBetween(today, examDate);

/** What a new cycle starts in. */
export function defaultPhase(examDate: string | null, today: string): StudyPhase {
  const left = daysToExam(examDate, today);
  return left !== null && left < POST_DAYS ? 'post' : 'pre';
}

/** The switch to propose, never to make: the dates say one thing and the stored phase another. */
export function proposedPhase({ study_phase, exam_date }: Pick<StudentProfile, 'study_phase' | 'exam_date'>, today: string): StudyPhase | null {
  if (study_phase === 'pre') return defaultPhase(exam_date, today) === 'post' ? 'post' : null;
  // A sprint needs an exam ahead. One set far away is warned about, not reverted.
  return daysToExam(exam_date, today) === null ? 'pre' : null;
}

export const inTaper = (phase: StudyPhase, examDate: string | null, today: string) => {
  const left = daysToExam(examDate, today);
  return phase === 'post' && left !== null && left <= TAPER_DAYS;
};

/** The availability as the phase plans it. The stored hours are left as they are. */
export const phaseDays = (days: Day[], phase: StudyPhase) =>
  phase === 'post' ? days : days.map((d) => (d.net_hours > PRE_DAILY_CAP ? { ...d, net_hours: PRE_DAILY_CAP } : d));

/** What an emphasis counts for in the cycle. The stored one is left as it is. */
export const phaseEmphasis = (emphasis: number, phase: StudyPhase) =>
  phase === 'post' ? emphasis : Math.min(PRE_EMPHASIS_MAX, Math.max(PRE_EMPHASIS_MIN, emphasis));

/** Whether a sprint has gone a week without a full mock exam. */
export const mockDue = (mocks: MockExam[], today: string) => !mocks.some((m) => m.date > addDays(today, -MOCK_EVERY_DAYS) && m.date <= today);

/**
 * How far, in percent, the last seven days went above the average of the three weeks before them; null unless
 * that is a sudden jump. Needs four weeks of history, so that a beginning is not read as one.
 */
export function volumeSpike(studied: Map<string, number>, today: string): number | null {
  const oldest = addDays(today, -27);
  const recentFrom = addDays(today, -6);
  let started = false;
  let recent = 0;
  let before = 0;
  for (const [date, minutes] of studied) {
    if (minutes <= 0 || date > today) continue;
    if (date <= oldest) started = true;
    if (date >= recentFrom) recent += minutes;
    else if (date >= oldest) before += minutes;
  }
  const average = before / 3;
  if (!started || average < SPIKE_FLOOR) return null;
  const jump = Math.round((recent / average - 1) * 100);
  return jump > SPIKE_PERCENT ? jump : null;
}

/** Bounds of what the exam notice's points can do to a subject's share. */
const INCIDENCE_MIN = 0.75;
const INCIDENCE_MAX = 1.5;
const WEAK_BOOST = 1.3;
const STRONG_CUT = 0.9;
const NEW_BOOST = 1.3;
const UNSTARTED_CUT = 0.6;

interface Reweigh {
  subjects: Subject[];
  progress: SubjectProgress[];
  /** Answers per subject, as `bySubject` counts them. */
  practice: { id: number | null; total: number; accuracy: number | null }[];
  accuracyTarget: AppState['config']['accuracy_target'];
  /** The subjects the notice brought in. */
  added: Set<number>;
}

/**
 * The emphases a sprint suggests: more for what the notice scores high, for weak accuracy and for what the notice
 * added; less for what is worth little and was never started. Only the subjects that would change come back.
 */
export function sprintEmphases({ subjects, progress, practice, accuracyTarget, added }: Reweigh): EmphasisChange[] {
  const named = subjects.filter(isActive);
  const pointed = named.flatMap((s) => (s.points === null ? [] : [s.points]));
  const average = pointed.reduce((sum, p) => sum + p, 0) / pointed.length;
  const answers = new Map(practice.map((row) => [row.id, row]));
  const studied = new Map(progress.map((p) => [p.subject_id, p.studied_minutes + p.current_lesson]));
  const started = (s: Subject) => (studied.get(s.id) ?? 0) > 0 || (answers.get(s.id)?.total ?? 0) > 0;
  // With nothing started anywhere, being unstarted tells no subject from another.
  const anyStarted = named.some(started);

  return named.flatMap((s) => {
    const incidence =
      s.points === null || !(average > 0) ? 1 : Math.min(INCIDENCE_MAX, Math.max(INCIDENCE_MIN, s.points / average));
    const row = answers.get(s.id);
    const target = (s.accuracy_target ?? accuracyTarget) / 100;
    const measured = !!row && row.total >= MIN_PASS_SAMPLE;
    const accuracy = !measured ? 1 : row.accuracy! < target ? WEAK_BOOST : STRONG_CUT;
    const isNew = added.has(s.id);
    const idle = anyStarted && !isNew && incidence <= 1 && !started(s) ? UNSTARTED_CUT : 1;
    const emphasis = Math.min(
      EMPHASIS_MAX,
      Math.max(EMPHASIS_MIN, Math.round(s.emphasis * incidence * accuracy * (isNew ? NEW_BOOST : 1) * idle * 10) / 10),
    );
    return emphasis === s.emphasis ? [] : [{ id: s.id, emphasis }];
  });
}

/** Back to the foundation: the emphases held before the sprint. */
export const foundationEmphases = (subjects: Subject[]): EmphasisChange[] =>
  subjects.flatMap((s) =>
    s.foundation_emphasis === null || s.foundation_emphasis === s.emphasis ? [] : [{ id: s.id, emphasis: s.foundation_emphasis }],
  );
