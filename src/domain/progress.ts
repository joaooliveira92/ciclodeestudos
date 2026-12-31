import type { CursorPatch, StudyCursor, SubjectProgress } from '../db/types';

export const SEGMENTS = [10, 20, 30, 40, 50, 60, 70, 80, 90, 100];

export const emptyProgress = (subjectId: number): SubjectProgress => ({
  subject_id: subjectId,
  total_lessons: null,
  current_lesson: 0,
  page_start: null,
  page_end: null,
  studied_minutes: 0,
  question_start: null,
  question_end: null,
  last_studied_on: null,
});

export function progressRatio({ total_lessons, current_lesson }: SubjectProgress): number | null {
  return total_lessons === null || total_lessons === 0 ? null : Math.min(1, current_lesson / total_lessons);
}

export const isSegmentFilled = (ratio: number | null, k: number) => ratio !== null && ratio * 100 >= k - 1e-9;

export const extraLessons = ({ total_lessons, current_lesson }: SubjectProgress) =>
  total_lessons === null ? 0 : Math.max(0, current_lesson - total_lessons);

export const isRangeInverted = (start: number | null, end: number | null) =>
  start !== null && end !== null && end < start;

export function blockTime(allocated: number | null, elapsed: number) {
  if (allocated === null) return { remaining: null, excess: 0 };
  const block = Math.round(allocated);
  return { remaining: Math.max(0, block - elapsed), excess: Math.max(0, elapsed - block) };
}

/** What is left of a subject's block, counting what was already studied if the student stopped in it. A finished block starts over. */
export function blockMinutes(allocated: number | null, cursor: StudyCursor, subjectId: number) {
  const { remaining } = blockTime(allocated, cursor.stopped_subject_id === subjectId ? cursor.elapsed_minutes : 0);
  return remaining === null ? null : remaining || Math.round(allocated!) || null;
}

/** Where to resume after studying `minutes` of a subject. `ids` are the cycle's subjects, in order. */
export function cursorAfterSession(cursor: StudyCursor, ids: number[], subjectId: number, minutes: number, today: string): CursorPatch {
  const same = cursor.stopped_subject_id === subjectId;
  const at = ids.indexOf(subjectId);
  return {
    stoppedSubjectId: subjectId,
    // A next subject chosen by hand stays while the block is the same.
    nextSubjectId: (same ? cursor.next_subject_id : null) ?? (at < 0 ? null : ids[(at + 1) % ids.length]),
    elapsedMinutes: (same ? cursor.elapsed_minutes : 0) + minutes,
    updatedOn: today,
  };
}
