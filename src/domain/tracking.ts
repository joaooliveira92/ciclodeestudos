/** The figures of "Acompanhamento", over the study log. */
import type { StudyLogEntry, Subject } from '../db/types';
import { addDays } from './questions';
import { mondayOf } from './stats';

export type Unit = 'day' | 'week' | 'month';

/** Subjects past this many share one "Outras" series: more colours can't be told apart. */
export const MAX_SERIES = 8;

const nextMonth = (first: string) => {
  const [year, month] = first.split('-').map(Number);
  return month === 12 ? `${year + 1}-01-01` : `${year}-${String(month + 1).padStart(2, '0')}-01`;
};

export const bucketOf = (date: string, unit: Unit) =>
  unit === 'day' ? date : unit === 'week' ? mondayOf(date) : `${date.slice(0, 7)}-01`;

/** Minutes of each subject from `from` to `to`, both included, the most studied first. */
export function studyTime(subjects: Subject[], log: StudyLogEntry[], from: string, to: string) {
  const minutes = new Map<number, number>();
  for (const entry of log) {
    if (entry.date >= from && entry.date <= to) {
      minutes.set(entry.subject_id, (minutes.get(entry.subject_id) ?? 0) + entry.minutes);
    }
  }
  // Ties keep the order of the cycle.
  return subjects
    .filter((s) => minutes.has(s.id))
    .map((s) => ({ id: s.id, name: s.name.trim() || 'Sem nome', minutes: minutes.get(s.id)! }))
    .sort((a, b) => b.minutes - a.minutes);
}

/**
 * The subjects that get a colour of their own, in the order of the cycle. Chosen over the whole log,
 * so that changing the period never repaints a subject.
 */
export function coloured(subjects: Subject[], log: StudyLogEntry[]) {
  const top = new Set(studyTime(subjects, log, '', '9999-99-99').slice(0, MAX_SERIES).map((s) => s.id));
  return subjects.filter((s) => top.has(s.id)).map((s) => s.id);
}

export interface Period {
  date: string;
  total: number;
  /** Minutes by subject id. */
  bySubject: Map<number, number>;
}

/** One entry per day, week or month from `from` to `to`, empty ones too. */
export function timeline(log: StudyLogEntry[], from: string, to: string, unit: Unit): Period[] {
  const periods = new Map<string, Period>();
  if (from > to) return [];
  for (let date = bucketOf(from, unit); date <= to; date = unit === 'month' ? nextMonth(date) : addDays(date, unit === 'day' ? 1 : 7)) {
    periods.set(date, { date, total: 0, bySubject: new Map() });
  }
  for (const { date, subject_id, minutes } of log) {
    if (date < from || date > to) continue;
    const period = periods.get(bucketOf(date, unit))!;
    period.total += minutes;
    period.bySubject.set(subject_id, (period.bySubject.get(subject_id) ?? 0) + minutes);
  }
  return [...periods.values()];
}
