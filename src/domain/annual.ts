/** The figures of "Visão anual": one calendar year of the study log, day by day. */
import type { Activity, StudyLogEntry } from '../db/types';
import { pauseSummary } from './activity';
import { addDays, addMonths, weekdayIndex } from './calendar';
import type { Bucket } from './stats';

export interface HeatDay {
  date: string;
  minutes: number;
  /** 0 with no study, then a quarter of the year's longest day each. */
  level: number;
}

/** A run of studied days with nothing but rest days between them; `days` counts the studied ones. */
export interface Streak {
  days: number;
  from: string;
  to: string;
}

/** Minutes by date, up to `today`: the days that count as studied. */
export function studiedDays(log: StudyLogEntry[], today: string) {
  const days = new Map<string, number>();
  for (const { date, minutes } of log) {
    if (date <= today) days.set(date, (days.get(date) ?? 0) + minutes);
  }
  return days;
}

/** Every day of the year, 365 or 366 of them. */
export function heatYear(days: Map<string, number>, year: number): HeatDay[] {
  const list: HeatDay[] = [];
  for (let date = `${year}-01-01`; date <= `${year}-12-31`; date = addDays(date, 1)) {
    list.push({ date, minutes: days.get(date) ?? 0, level: 0 });
  }
  const most = Math.max(1, ...list.map((d) => d.minutes));
  for (const day of list) day.level = Math.ceil((day.minutes / most) * 4);
  return list;
}

const never = () => false;

/** Whether only rest days lie between two studied dates. */
function joined(from: string, to: string, rest: (date: string) => boolean) {
  for (let date = addDays(from, 1); date < to; date = addDays(date, 1)) if (!rest(date)) return false;
  return true;
}

/** The longest run among the dates from `from` to `to`; the latest one when two tie. */
export function longestStreak(days: Map<string, number>, from = '', to = '9999-99-99', rest: (date: string) => boolean = never): Streak | null {
  let best: Streak | null = null;
  let run: Streak | null = null;
  for (const date of [...days.keys()].sort()) {
    if (date < from || date > to) continue;
    run = run && joined(run.to, date, rest) ? { days: run.days + 1, from: run.from, to: date } : { days: 1, from: date, to: date };
    if (!best || run.days >= best.days) best = run;
  }
  return best;
}

/** The run that reaches today, which can still be studied. A rest day neither counts nor breaks it. */
export function currentStreak(days: Map<string, number>, today: string, rest: (date: string) => boolean = never): number {
  let first = today;
  for (const date of days.keys()) if (date < first) first = date;
  let length = 0;
  for (let date = today; date >= first; date = addDays(date, -1)) {
    if (days.has(date)) length++;
    else if (date !== today && !rest(date)) break;
  }
  return length;
}

const minutesBetween = (log: StudyLogEntry[], from: string, to: string) =>
  log.reduce((sum, e) => (e.date >= from && e.date <= to ? sum + e.minutes : sum), 0);

/**
 * The year's time against the year before. The year under way is compared up to the same day of the
 * year (29/02 against 28/02); a year that is over, whole against whole.
 */
export function compareYears(log: StudyLogEntry[], year: number, today: string) {
  const partial = today.startsWith(`${year}-`);
  const to = partial ? today : `${year}-12-31`;
  const previousTo = partial ? addMonths(today, -12) : `${year - 1}-12-31`;
  const minutes = minutesBetween(log, `${year}-01-01`, to);
  const previous = minutesBetween(log, `${year - 1}-01-01`, previousTo);
  return {
    partial,
    previousTo,
    minutes,
    previous,
    delta: minutes - previous,
    /** Null with nothing to divide by. */
    change: previous > 0 ? (minutes - previous) / previous : null,
  };
}

/** The year's totals. `passes` holds every dated set of questions, whatever it came from. */
export function yearTotals(log: StudyLogEntry[], activities: Activity[], passes: Bucket[], year: number) {
  const prefix = `${year}-`;
  const own = activities.filter((a) => a.date.startsWith(prefix));
  const answered = passes.filter((p) => p.date.startsWith(prefix));
  return {
    minutes: minutesBetween(log, `${year}-01-01`, `${year}-12-31`),
    exercises: answered.reduce((sum, p) => sum + p.total, 0),
    correct: answered.reduce((sum, p) => sum + p.correct, 0),
    pages: own.reduce((sum, a) => sum + (a.pages_read ?? 0), 0),
    /** Focus over focus and pause of the whole year, over the sessions that know their pauses. */
    efficiency: pauseSummary(own).efficiency,
    sessions: own.length,
    timed: own.filter((a) => a.pause_seconds !== null).length,
  };
}

/** Blank cells before 1 January, in weeks that start on Monday as the calendar's do. */
export const leadingCells = (year: number) => weekdayIndex(`${year}-01-01`);
