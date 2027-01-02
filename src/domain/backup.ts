/** When the today page asks for a backup: the data lives in one browser, and an old copy loses what came after. */
import type { AppState } from '../db/types';
import { daysBetween } from './questions';

/** A backup this many days old is due for another. */
export const BACKUP_EVERY_DAYS = 7;
/** How long "Not now" keeps the reminder away. */
export const SNOOZE_DAYS = 3;

/** Whether anything was recorded that couldn't simply be typed in again. */
export const hasHistory = ({ studyLog, activities, mockExams, questions }: AppState) =>
  studyLog.length > 0 ||
  activities.length > 0 ||
  mockExams.length > 0 ||
  // The catalog's own topics appear with their subject: only a study or a result on one is history.
  questions.some((t) => t.is_custom || t.rounds.some((r) => r.date !== null || r.total !== null));

/** `last` is the day of the last export on this device, and `snoozed` the day the reminder was put off. */
export function backupDue(last: string | null, snoozed: string | null, today: string) {
  if (snoozed !== null && daysBetween(snoozed, today) < SNOOZE_DAYS) return false;
  return last === null || daysBetween(last, today) >= BACKUP_EVERY_DAYS;
}
