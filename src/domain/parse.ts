import { MAX_ACTIVITY_PAGES, MAX_REVIEW_GAP } from '../db/types';
import { locale } from '../i18n/locale';
import { messages } from '../i18n/locale';

const msg = messages(
  {
    integers: 'Use apenas números inteiros, a partir de zero.',
    pages: (max: number) => `As páginas lidas vão de 0 a ${max}.`,
    missingTotal: 'Falta o total de exercícios feitos.',
    missingCorrect: 'Falta o número de acertos.',
    tooManyCorrect: 'Os acertos não podem passar dos exercícios feitos.',
  },
  {
    integers: 'Use whole numbers only, zero or more.',
    pages: (max: number) => `Pages read must be from 0 to ${max}.`,
    missingTotal: 'The number of questions done is missing.',
    missingCorrect: 'The number of correct answers is missing.',
    tooManyCorrect: 'Correct answers can’t exceed the questions done.',
  },
);

export const EMPHASIS_MIN = 0.5;
export const EMPHASIS_MAX = 2.0;
export const HOURS_MAX = 24;

/** As many decimals as a field shows, so the value in use is the one on screen. */
const toShown = (value: number) => (Math.abs(value) < 1e15 ? Math.round(value * 100) / 100 : value);

export const clampHours = (hours: number) => toShown(Math.min(HOURS_MAX, Math.max(0, hours)));

/**
 * Accepts "." as the decimal separator, and in Portuguese "," too: in English that one separates thousands,
 * so reading it as decimals would store a thousand as one. Returns null for anything that is not a number.
 */
export function parseDecimal(raw: string): number | null {
  const text = locale === 'en-US' ? raw.trim() : raw.trim().replace(',', '.');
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
  return value === null || value < 0 ? undefined : clampHours(value) + 0;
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
  return value === null ? undefined : Math.min(EMPHASIS_MAX, Math.max(EMPHASIS_MIN, toShown(value)));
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
  return value === null || value < 0 ? undefined : toShown(value) + 0;
}

/** Optional personal weight; zero would erase a subject, so it must be positive. */
export function commitWeight(raw: string): number | null | undefined {
  if (raw.trim() === '') return null;
  const value = parseDecimal(raw);
  return value === null || toShown(value) <= 0 ? undefined : toShown(value);
}

/** Days between two passes: at least one. */
export function commitGap(raw: string): number | undefined {
  const value = parseInteger(raw, 1);
  return value !== undefined && value <= MAX_REVIEW_GAP ? value : undefined;
}

/** The two counts of a session: both empty means none were answered. */
export function commitQuestions(total: string, correct: string): { questions: { total: number; correct: number } | null } | { error: string } {
  const done = commitOptionalInteger(total, 0);
  const right = commitOptionalInteger(correct, 0);
  if (done === undefined || right === undefined) return { error: msg.integers };
  if (done === null && right === null) return { questions: null };
  if (done === null) return { error: msg.missingTotal };
  if (right === null) return { error: msg.missingCorrect };
  if (right > done) return { error: msg.tooManyCorrect };
  return { questions: { total: done, correct: right } };
}

/** Pages read in a session: empty means not recorded. */
export function commitPages(raw: string): { pages: number | null } | { error: string } {
  const pages = commitOptionalInteger(raw, 0);
  return pages === undefined || (pages ?? 0) > MAX_ACTIVITY_PAGES
    ? { error: msg.pages(MAX_ACTIVITY_PAGES) }
    : { pages };
}
