/** Dates are stored as ISO `YYYY-MM-DD` and shown as `DD/MM/AAAA`. String handling avoids timezone shifts. */

export function formatDate(iso: string | null): string {
  if (iso === null) return '';
  const [year, month, day] = iso.split('-');
  return `${day}/${month}/${year}`;
}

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

/** `HH:MM` in São Paulo. */
export const timeInSaoPaulo = (now = new Date()) => saoPauloTime.format(now);
