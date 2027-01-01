import type { Day } from '../db/types';
import { formatDayMonth } from './date';
import { locale, messages } from '../i18n/locale';

const msg = messages(
  {
    week: (from: string, to: string, year: string) => `${from} a ${to} de ${year}`,
    everyWeekday: [
      'todas as segundas-feiras',
      'todas as terças-feiras',
      'todas as quartas-feiras',
      'todas as quintas-feiras',
      'todas as sextas-feiras',
      'todos os sábados',
      'todos os domingos',
    ],
    weekdays: ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo'],
    weekdaysShort: ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'],
  },
  {
    week: (from: string, to: string, year: string) => `${from} to ${to}, ${year}`,
    everyWeekday: ['every Monday', 'every Tuesday', 'every Wednesday', 'every Thursday', 'every Friday', 'every Saturday', 'every Sunday'],
    weekdays: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
    weekdaysShort: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
  },
);

/**
 * Availability repeats every week, so a calendar date takes the hours of its weekday.
 * Dates are ISO `YYYY-MM-DD` strings, computed in UTC to stay clear of timezone shifts.
 */

export type CalendarView = 'day' | 'week' | 'month';

const toDate = (iso: string) => new Date(`${iso}T00:00:00Z`);
const toIso = (date: Date) => date.toISOString().slice(0, 10);

export function addDays(iso: string, amount: number): string {
  const date = toDate(iso);
  date.setUTCDate(date.getUTCDate() + amount);
  return toIso(date);
}

/** Keeps the day of the month, or the last one if the target month is shorter. */
export function addMonths(iso: string, amount: number): string {
  const [year, month, day] = iso.split('-').map(Number);
  const last = new Date(Date.UTC(year, month + amount, 0)).getUTCDate();
  return toIso(new Date(Date.UTC(year, month - 1 + amount, Math.min(day, last))));
}

/** 0 = Segunda … 6 = Domingo, matching `daily_availability.day_index`. */
export const weekdayIndex = (iso: string) => (toDate(iso).getUTCDay() + 6) % 7;

export const weekDates = (iso: string) => {
  const monday = addDays(iso, -weekdayIndex(iso));
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
};

/** Whole weeks, Monday first, covering the month of `iso`. */
export function monthGrid(iso: string): string[] {
  const first = `${iso.slice(0, 7)}-01`;
  const last = addDays(addMonths(first, 1), -1);
  const end = addDays(last, 6 - weekdayIndex(last));
  const dates: string[] = [];
  for (let date = addDays(first, -weekdayIndex(first)); date <= end; date = addDays(date, 1)) dates.push(date);
  return dates;
}

export const inSameMonth = (a: string, b: string) => a.slice(0, 7) === b.slice(0, 7);

export const hoursOn = (days: Day[], iso: string) => days[weekdayIndex(iso)].net_hours;

export const totalHours = (days: Day[], dates: string[]) => dates.reduce((sum, d) => sum + hoursOn(days, d), 0);

/** Which dates have no hours planned. With none planned at all there is no plan, so no date is rest. */
export function restDays(days: Day[]) {
  const planned = days.some((d) => d.net_hours > 0);
  return (iso: string) => planned && hoursOn(days, iso) === 0;
}

export function shift(view: CalendarView, iso: string, direction: -1 | 1): string {
  if (view === 'month') return addMonths(iso, direction);
  return addDays(iso, direction * (view === 'week' ? 7 : 1));
}

// Built once: constructing a formatter costs far more than using one.
const titleFormat = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(locale, { timeZone: 'UTC', ...options });
const monthTitle = titleFormat({ month: 'long', year: 'numeric' });
const dayTitle = titleFormat({ weekday: 'long', day: 'numeric', month: 'long' });

export const dayNumber = (iso: string) => Number(iso.slice(8));
export const shortDate = (iso: string) => formatDayMonth(iso);

function weekTitle(iso: string) {
  const dates = weekDates(iso);
  return msg.week(shortDate(dates[0]), shortDate(dates[6]), dates[6].slice(0, 4));
}

export function periodTitle(view: CalendarView, iso: string): string {
  const title =
    view === 'month' ? monthTitle.format(toDate(iso)) : view === 'day' ? dayTitle.format(toDate(iso)) : weekTitle(iso);
  return title.charAt(0).toUpperCase() + title.slice(1);
}

/** Says which dates an edit reaches. */
export const EVERY_WEEKDAY = msg.everyWeekday;

/** By `weekdayIndex`. The stored `day_label` stays in Portuguese whatever the language. */
export const WEEKDAY_NAMES = msg.weekdays;
export const WEEKDAY_SHORT_NAMES = msg.weekdaysShort;

/** Number of hour blocks to draw: at least a working day, at most a whole one. */
export const blockScale = (days: Day[]) =>
  Math.min(24, Math.max(8, ...days.map((d) => Math.ceil(d.net_hours))));
