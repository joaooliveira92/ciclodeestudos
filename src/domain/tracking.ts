/** The figures of the tracking page, over the study log. */
import type { StudyLogEntry, Subject } from '../db/types';
import { addDays } from './questions';
import { common } from '../i18n/common';

export type Unit = 'day' | 'week' | 'month';

/** Subjects past this many share one "other" series: more colours can't be told apart. */
export const MAX_SERIES = 8;

const nextMonth = (first: string) => {
  const [year, month] = first.split('-').map(Number);
  return month === 12 ? `${year + 1}-01-01` : `${year}-${String(month + 1).padStart(2, '0')}-01`;
};

/** Weeks of the tracking page start on Sunday. */
export const sundayOf = (date: string) => addDays(date, -new Date(`${date}T00:00:00Z`).getUTCDay());

export const bucketOf = (date: string, unit: Unit) =>
  unit === 'day' ? date : unit === 'week' ? sundayOf(date) : `${date.slice(0, 7)}-01`;

/** A calendar period that can be chosen and stepped through. */
export type Grain = 'day' | 'week' | 'month' | 'year';

/** First and last day of the day, week, month or year holding `date`. */
export function periodOf(grain: Grain, date: string): [from: string, to: string] {
  if (grain === 'day') return [date, date];
  if (grain === 'week') return [sundayOf(date), addDays(sundayOf(date), 6)];
  if (grain === 'year') return [`${date.slice(0, 4)}-01-01`, `${date.slice(0, 4)}-12-31`];
  const first = `${date.slice(0, 7)}-01`;
  return [first, addDays(nextMonth(first), -1)];
}

/** A day of the period right before (`by` -1) or after (`by` 1) the one holding `date`. */
export function stepPeriod(grain: Grain, date: string, by: 1 | -1) {
  const [from, to] = periodOf(grain, date);
  return by === 1 ? addDays(to, 1) : addDays(from, -1);
}

/**
 * The dates chosen by hand, an empty one standing for the end of what was recorded: the first
 * activity, and today or the last activity if that is later. `log` is ordered by date.
 */
export function customPeriod(log: StudyLogEntry[], today: string, from: string | null, to: string | null): [string, string] {
  const first = log[0]?.date ?? today;
  const last = log.at(-1)?.date ?? today;
  return [from ?? (to !== null && to < first ? to : first), to ?? [last, today, from ?? ''].sort().at(-1)!];
}

/** Columns for a range chosen by hand: days up to a month, weeks up to a year, then months. */
export function unitFor(from: string, to: string): Unit {
  const days = (Date.parse(to) - Date.parse(from)) / 86_400_000 + 1;
  return days <= 31 ? 'day' : days <= 366 ? 'week' : 'month';
}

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
    .map((s) => ({ id: s.id, name: s.name.trim() || common.noName, minutes: minutes.get(s.id)! }))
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
