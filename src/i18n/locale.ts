import { STORAGE_ID } from './storage';

/**
 * The language of the app, a choice of this device like the theme. It can change while the app runs: texts
 * and formatters are looked up when they are used, and what is on screen is rendered again by the
 * subscriber in `state/useLocale.ts`.
 */
export const LOCALES = ['en-US', 'pt-BR'] as const;
export type Locale = (typeof LOCALES)[number];

const KEY = `${STORAGE_ID}-locale`;

const isLocale = (value: unknown): value is Locale => LOCALES.includes(value as Locale);

/** The saved choice; without one, Portuguese for a Brazilian browser and English for any other. */
export function initialLocale(): Locale {
  try {
    const saved = localStorage.getItem(KEY);
    if (isLocale(saved)) return saved;
  } catch {
    // Storage is blocked, or this is the database worker, which is told by `adoptLocale`.
  }
  return globalThis.navigator?.language === 'pt-BR' ? 'pt-BR' : 'en-US';
}

export let locale: Locale = initialLocale();

const listeners = new Set<() => void>();

export function subscribeLocale(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function adoptLocale(next: Locale) {
  if (next === locale) return;
  locale = next;
  listeners.forEach((listener) => listener());
}

/** False when the choice can't be kept, and so would not survive a reload. */
export function chooseLocale(next: Locale): boolean {
  adoptLocale(next);
  try {
    localStorage.setItem(KEY, next);
  } catch {
    return false;
  }
  return true;
}

/** Something built from the language, such as a formatter: built once for each, when first asked for. */
export function localized<T>(build: (locale: Locale) => T): () => T {
  const built = new Map<Locale, T>();
  return () => {
    if (!built.has(locale)) built.set(locale, build(locale));
    return built.get(locale)!;
  };
}

/**
 * A module's texts in each language, from `src/locales`. The Portuguese side is typed as the English one,
 * so a missing or an extra key fails the type check. A text is looked up when it is read.
 */
export function messages<T extends object>(en: T, pt: NoInfer<T>): T {
  return new Proxy(en, { get: (_, key) => (locale === 'pt-BR' ? pt : en)[key as keyof T] });
}
