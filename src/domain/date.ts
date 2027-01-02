import { localized } from '../i18n/locale';

/** Dates are stored as ISO `YYYY-MM-DD` and shown in the order of the language. String handling avoids timezone shifts. */

export function formatDate(iso: string | null): string {
  if (iso === null) return '';
  return fullDate().format(dateOfUtc(iso));
}

/** A date without its year. */
export function formatDayMonth(iso: string): string {
  return dayMonth().format(dateOfUtc(iso));
}

/** The month and year of a date: `Dec 2026`. */
export const formatMonth = (iso: string) => month().format(dateOfUtc(iso)).replace(/ de |\./g, ' ').replace(/ +/g, ' ');

/** `Wednesday`, capitalised. */
export function formatWeekday(iso: string): string {
  const name = weekday().format(dateOfUtc(iso));
  return name.charAt(0).toUpperCase() + name.slice(1);
}

/** A date to head a screen with: `Dec 30, 2026`, `30 dez 2026`. */
export const formatDateHeading = (iso: string) => heading().format(dateOfUtc(iso)).replace(/ de |\./g, ' ').replace(/ +/g, ' ');

const weekday = localized((locale) => new Intl.DateTimeFormat(locale, { timeZone: 'UTC', weekday: 'long' }));
const heading = localized((locale) => new Intl.DateTimeFormat(locale, { timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric' }));

const month = localized((locale) => new Intl.DateTimeFormat(locale, { timeZone: 'UTC', month: 'short', year: 'numeric' }));

const dateOfUtc = (iso: string) => new Date(`${iso}T00:00:00Z`);

const numericDate = (options: Intl.DateTimeFormatOptions) =>
  localized((locale) => new Intl.DateTimeFormat(locale, { timeZone: 'UTC', month: '2-digit', day: '2-digit', ...options }));
const fullDate = numericDate({ year: 'numeric' });
const dayMonth = numericDate({});

/** The oldest date any field accepts. */
export const MIN_DATE = '1900-01-01';

/** The calendar works in local `Date`s; only the day, month and year are meant. */
export function dateOf(iso: string): Date {
  const [year, month, day] = iso.split('-').map(Number);
  return new Date(year, month - 1, day);
}

export function isoOf(date: Date): string {
  const pad = (n: number, width = 2) => String(n).padStart(width, '0');
  return `${pad(date.getFullYear(), 4)}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

// Built once: constructing a formatter costs far more than using one.
const saoPaulo = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/Sao_Paulo',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

export function todayInSaoPaulo(now = new Date()): string {
  const parts = saoPaulo.formatToParts(now);
  const get = (type: string) => parts.find((p) => p.type === type)!.value;
  return `${get('year')}-${get('month')}-${get('day')}`;
}

const saoPauloTime = new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });

/** `HH:MM` in Sao Paulo. */
export const timeInSaoPaulo = (now = new Date()) => saoPauloTime.format(now);
