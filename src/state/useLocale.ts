import { useEffect, useState } from 'preact/hooks';
import { locale, subscribeLocale } from '../i18n/locale';

/** Renders the caller again when the language changes. */
export function useLocale() {
  const [current, setCurrent] = useState(locale);
  useEffect(() => subscribeLocale(() => setCurrent(locale)), []);
  return current;
}
