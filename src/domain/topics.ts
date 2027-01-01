/**
 * Topics usually listed in exam notices for each discipline of the catalog, offered as suggestions when
 * registering them. A starting point: the notice of the exam is what counts.
 */
import { localized } from '../i18n/locale';
import en from '../locales/en-US/catalog';
import pt from '../locales/pt-BR/catalog';
import { normalize, type SubjectId } from './catalog';

/** A discipline is known by either of its names, whichever language it was registered in. */
const byName = localized((locale) => {
  const text = locale === 'pt-BR' ? pt : en;
  return new Map(
    (Object.keys(en.subjects) as SubjectId[]).flatMap((id) => {
      const list = text.subjects[id].topics.split('; ');
      return [en, pt].map((known) => [normalize(known.subjects[id].name), list] as const);
    }),
  );
});

/** The usual topics of a discipline; none for a name the catalog doesn't know. */
export const suggestedTopics = (subject: string): string[] => byName().get(normalize(subject)) ?? [];
