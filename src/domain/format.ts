import { locale } from '../i18n/locale';

const decimal = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 });
const oneToTwo = new Intl.NumberFormat(locale, { minimumFractionDigits: 1, maximumFractionDigits: 2 });
const plain = new Intl.NumberFormat(locale, { maximumFractionDigits: 2, useGrouping: false });

export const formatDecimal = (n: number) => decimal.format(n);

/** For input values: no thousands separator, so the text parses back unchanged. */
export const formatForInput = (n: number) => plain.format(n);

export const formatEmphasis = (n: number) => oneToTwo.format(n);

export function formatDelta(delta: number): string {
  if (delta === 0) return '0 min';
  return `${delta > 0 ? '+' : '-'}${decimal.format(Math.abs(delta))} min`;
}

/** "1h 15m" for an hour or more, otherwise null. */
export function formatHoursMinutes(minutes: number): string | null {
  if (minutes < 60) return null;
  return `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
}
