import { Field } from './Field';
import { messages } from '../i18n/locale';

const msg = messages({ pages: 'Páginas lidas (opcional)' }, { pages: 'Pages read (optional)' });

/** The pages read during a session, optional. */
export function PagesField({ value, onChange }: { value: string; onChange: (pages: string) => void }) {
  return (
    <Field label={msg.pages}>
      <input class="field num w-full text-right" inputMode="numeric" autocomplete="off" value={value} onInput={(e) => onChange(e.currentTarget.value)} />
    </Field>
  );
}
