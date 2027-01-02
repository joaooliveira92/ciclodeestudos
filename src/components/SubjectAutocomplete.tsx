/** Autocomplete 01 (shadcn-space), as on the question control, as the subject picker of the timer bar. */
import { useState } from 'preact/hooks';
import { normalize } from '../domain/catalog';
import { messages } from '../i18n/locale';
import en from '../locales/en-US/components/SubjectAutocomplete';
import pt from '../locales/pt-BR/components/SubjectAutocomplete';
import { Autocomplete, AutocompleteContent, AutocompleteEmpty, AutocompleteInput, AutocompleteItem, AutocompleteList, AutocompleteSeparator } from './ui/autocomplete';

const msg = messages(en, pt);

interface Choice {
  value: string;
  label: string;
}

interface Props {
  value: string;
  options: Choice[];
  /** Entries that do something instead of being chosen, listed after the matches. */
  actions: Choice[];
  onChange: (value: string) => void;
  placeholder: string;
  'aria-label': string;
}

export function SubjectAutocomplete({ value, options, actions, onChange, placeholder, ...rest }: Props) {
  // Null until something is typed: the field then shows the choice, and the list everything.
  const [typed, setTyped] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const chosen = options.find((o) => o.value === value)?.label ?? '';
  const query = normalize(typed ?? '');
  const matches = options.filter((o) => normalize(o.label).includes(query));

  const show = (next: boolean) => {
    setOpen(next);
    if (!next) setTyped(null);
  };
  const choose = (next: string | null) => {
    show(false);
    onChange(next ?? '');
  };
  const item = (choice: Choice) => (
    <AutocompleteItem key={choice.value} value={choice.value} label={choice.label} className="pointer-coarse:min-h-11">
      {choice.label}
    </AutocompleteItem>
  );

  return (
    <Autocomplete value={value || null} onValueChange={choose} inputValue={typed ?? chosen} onInputValueChange={setTyped} open={open} onOpenChange={show}>
      <AutocompleteInput
        aria-label={rest['aria-label']}
        placeholder={placeholder}
        autocomplete="off"
        spellcheck={false}
        className="h-9 rounded-md bg-canvas text-ellipsis pointer-coarse:min-h-11"
        onFocus={(e) => {
          e.currentTarget.select();
          show(true);
        }}
        onClick={() => show(true)}
        onBlur={() => show(false)}
        onKeyDown={(e) => {
          // Enter with nothing highlighted takes the first match.
          if (e.key === 'Enter' && open && typed && matches[0] && !e.currentTarget.getAttribute('aria-activedescendant')) {
            choose(matches[0].value);
          }
        }}
      />
      {/* Above the field: the bar is at the foot of the page. */}
      <AutocompleteContent side="top" className="bg-panel">
        <AutocompleteList className="max-h-72">
          {matches.length === 0 && <AutocompleteEmpty>{msg.none}</AutocompleteEmpty>}
          {matches.map(item)}
          <AutocompleteSeparator />
          {actions.map(item)}
        </AutocompleteList>
      </AutocompleteContent>
    </Autocomplete>
  );
}
