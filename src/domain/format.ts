import { localized, messages } from '../i18n/locale';
import en from '../locales/en-US/units';
import pt from '../locales/pt-BR/units';

export const unit = messages(en, pt);

const decimal = localized((locale) => new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }));
const oneToTwo = localized((locale) => new Intl.NumberFormat(locale, { minimumFractionDigits: 1, maximumFractionDigits: 2 }));
const plain = localized((locale) => new Intl.NumberFormat(locale, { maximumFractionDigits: 2, useGrouping: false }));

export const formatDecimal = (n: number) => decimal().format(n);

/** For input values: no thousands separator, so the text parses back unchanged. */
export const formatForInput = (n: number) => plain().format(n);

export const formatEmphasis = (n: number) => oneToTwo().format(n);

export function formatDelta(delta: number): string {
  if (delta === 0) return `0 ${unit.minute}`;
  return `${delta > 0 ? '+' : '-'}${decimal().format(Math.abs(delta))} ${unit.minute}`;
}

/** A recorded or planned duration: "36m", "1h 24m", "2h 00m". `HH:MM:SS` is for a running timer. */
export const formatMinutes = (minutes: number) => formatHoursMinutes(minutes) ?? unit.compactMinutes(minutes);

/** "1h 15m" for an hour or more, otherwise null. */
export function formatHoursMinutes(minutes: number): string | null {
  if (minutes < 60) return null;
  return unit.duration(Math.floor(minutes / 60), minutes % 60);
}
