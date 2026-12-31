/**
 * The language of the app, a choice of this device like the theme. It is read once, when the page loads,
 * so modules may build what they show as they are imported; choosing another reloads the page.
 */

export const LOCALES = ['pt-BR', 'en-US'] as const;
export type Locale = (typeof LOCALES)[number];

const KEY = 'ciclo-pre-locale';

function stored(): Locale {
  try {
    return localStorage.getItem(KEY) === 'en-US' ? 'en-US' : 'pt-BR';
  } catch {
    // Storage is blocked, or this is the database worker, which is told by `adoptLocale`.
    return 'pt-BR';
  }
}

export let locale: Locale = stored();

export const adoptLocale = (next: Locale) => {
  locale = next;
};

/** False when the choice can't be kept, and so would not survive the reload. */
export function chooseLocale(next: Locale): boolean {
  try {
    localStorage.setItem(KEY, next);
  } catch {
    return false;
  }
  location.reload();
  return true;
}

/**
 * A module's texts in each language. Both sides need the same keys, or the build fails. A text is looked
 * up when it is read, as the database worker learns the language only after its modules are loaded.
 */
export function messages<T extends object>(pt: T, en: NoInfer<T>): T {
  return new Proxy(pt, { get: (_, key) => (locale === 'en-US' ? en : pt)[key as keyof T] });
}
