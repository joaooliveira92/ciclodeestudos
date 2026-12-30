export const EMPHASIS_MIN = 0.5;
export const EMPHASIS_MAX = 2.0;

/** Accepts "," or "." as the decimal separator. Returns null for anything that is not a number. */
export function parseDecimal(raw: string): number | null {
  const text = raw.trim().replace(',', '.');
  if (!/^-?(\d+(\.\d*)?|\.\d+)$/.test(text)) return null;
  const value = Number(text);
  return Number.isFinite(value) ? value : null;
}

/*
 * Commit rules: each returns the value to persist, or undefined to revert to the last saved one.
 */

export function commitHours(raw: string): number | undefined {
  if (raw.trim() === '') return 0;
  const value = parseDecimal(raw);
  return value === null || value < 0 ? undefined : value + 0;
}

export function commitSubjectCount(raw: string): number | null | undefined {
  const text = raw.trim();
  if (text === '') return null;
  if (!/^\d+$/.test(text)) return undefined;
  const value = Number(text);
  return Number.isSafeInteger(value) && value > 0 ? value : undefined;
}

export function commitEmphasis(raw: string): number | undefined {
  const value = parseDecimal(raw);
  return value === null ? undefined : Math.min(EMPHASIS_MAX, Math.max(EMPHASIS_MIN, value));
}

/** Whole numbers from `min` up. */
function parseInteger(raw: string, min: number): number | undefined {
  const text = raw.trim();
  if (!/^\d+$/.test(text)) return undefined;
  const value = Number(text);
  return Number.isSafeInteger(value) && value >= min ? value : undefined;
}

/** For optional fields: empty clears to null. */
export const commitOptionalInteger = (raw: string, min: number) =>
  raw.trim() === '' ? null : parseInteger(raw, min);

/** For counters: empty means zero. */
export const commitCounter = (raw: string) => (raw.trim() === '' ? 0 : parseInteger(raw, 0));

/** Optional points from the exam notice. */
export function commitPoints(raw: string): number | null | undefined {
  if (raw.trim() === '') return null;
  const value = parseDecimal(raw);
  return value === null || value < 0 ? undefined : value + 0;
}

/** Optional personal weight; zero would erase a subject, so it must be positive. */
export function commitWeight(raw: string): number | null | undefined {
  if (raw.trim() === '') return null;
  const value = parseDecimal(raw);
  return value === null || value <= 0 ? undefined : value;
}
