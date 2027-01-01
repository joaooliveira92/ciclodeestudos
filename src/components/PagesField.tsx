import { Field } from './Field';
import { messages } from '../i18n/locale';
import en from '../locales/en-US/components/PagesField';
import pt from '../locales/pt-BR/components/PagesField';

const msg = messages(en, pt);

/** The pages read during a session, optional. */
export function PagesField({ value, onChange }: { value: string; onChange: (pages: string) => void }) {
  return (
    <Field label={msg.pages}>
      <input class="field num w-full text-right" inputMode="numeric" autocomplete="off" value={value} onInput={(e) => onChange(e.currentTarget.value)} />
    </Field>
  );
}
