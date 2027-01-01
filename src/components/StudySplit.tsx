import { SPLIT_DAYS, type Split } from '../domain/split';
import { messages } from '../i18n/locale';
import en from '../locales/en-US/components/StudySplit';
import pt from '../locales/pt-BR/components/StudySplit';

const msg = messages(en, pt);

/** A subject's theory and questions: the target, what was done lately and the mode that is behind. */
export function StudySplit({ split, class: className = '' }: { split: Split; class?: string }) {
  const { target, actual, behind } = split;
  return (
    <p class={className}>
      {msg.target(target, 100 - target)} {actual === null ? msg.nothing(SPLIT_DAYS) : msg.actual(SPLIT_DAYS, actual, 100 - actual)}
      {behind && <strong class="ml-1 font-medium text-fg">{msg.next[behind]}</strong>}
    </p>
  );
}
