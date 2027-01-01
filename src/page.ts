import { locale, messages } from './i18n/locale';
import en from './locales/en-US/page';
import pt from './locales/pt-BR/page';

const msg = messages(en, pt);

/** What the document says about itself, outside what the app renders. */
export function describePage() {
  document.documentElement.lang = locale;
  document.querySelector('meta[name="description"]')?.setAttribute('content', msg.description);
  document.querySelector('link[rel="manifest"]')?.setAttribute('href', msg.manifest);
}
