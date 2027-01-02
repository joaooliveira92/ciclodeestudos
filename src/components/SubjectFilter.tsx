/** Autocomplete 01 (shadcn-space) as the subject scope of the question control: all of them, or one. */
import { ChevronsUpDown } from 'lucide-preact';
import { useState } from 'preact/hooks';
import { normalize } from '../domain/catalog';
import { common } from '../i18n/common';
import { messages } from '../i18n/locale';
import en from '../locales/en-US/components/SubjectFilter';
import pt from '../locales/pt-BR/components/SubjectFilter';
import { SubjectMark } from './SubjectMark';
import { Autocomplete, AutocompleteClear, AutocompleteContent, AutocompleteEmpty, AutocompleteInput, AutocompleteItem, AutocompleteList } from './ui/autocomplete';

const msg = messages(en, pt);

export interface SubjectChoice {
  /** Null for all subjects. */
  id: number | null;
  name: string;
  topics: number;
  /** Topics with a late review. */
  late: number;
}

interface Props {
  value: number | null;
  /** The entry for all subjects comes first. */
  choices: SubjectChoice[];
  onChange: (id: number | null) => void;
}

const ALL = 'all';

export function SubjectFilter({ value, choices, onChange }: Props) {
  // Null until something is typed: the field then shows the chosen subject, and the list everything.
  const [typed, setTyped] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const chosen = value === null ? undefined : choices.find((c) => c.id === value);
  const query = normalize(typed ?? '');
  const shown = choices.filter((c) => normalize(c.name).includes(query));

  const show = (next: boolean) => {
    setOpen(next);
    if (!next) setTyped(null);
  };
  const choose = (key: string | null) => {
    show(false);
    onChange(key === null || key === ALL ? null : Number(key));
  };

  return (
    <Autocomplete
      value={chosen ? String(chosen.id) : null}
      inputValue={typed ?? chosen?.name ?? ''}
      onInputValueChange={setTyped}
      onValueChange={choose}
      open={open}
      onOpenChange={show}
    >
      <div class="relative">
        {chosen && <SubjectMark id={chosen.id!} class="pointer-events-none absolute top-1/2 left-2.5 z-10 -translate-y-1/2" />}
        <AutocompleteInput
          aria-label={msg.label}
          placeholder={`${msg.all} · ${choices[0].topics}`}
          autocomplete="off"
          spellcheck={false}
          className={`h-9 rounded-md bg-canvas pr-8 text-ellipsis pointer-coarse:min-h-11 ${chosen ? 'pl-6' : ''}`}
          onFocus={(e) => {
            e.currentTarget.select();
            show(true);
          }}
          onClick={() => show(true)}
          onBlur={() => show(false)}
          onKeyDown={(e) => {
            // Enter with nothing highlighted takes the first match.
            if (e.key === 'Enter' && typed && shown.length && !e.currentTarget.getAttribute('aria-activedescendant')) {
              choose(String(shown[0].id ?? ALL));
            }
          }}
        />
        {chosen ? (
          <AutocompleteClear aria-label={msg.clear} className="right-2.5" />
        ) : (
          <ChevronsUpDown size={14} class="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-fg-3" aria-hidden="true" />
        )}
      </div>
      <AutocompleteContent className="bg-panel">
        <AutocompleteList className="max-h-72">
          {shown.length === 0 && <AutocompleteEmpty>{msg.none}</AutocompleteEmpty>}
          {shown.map((choice) => (
            <AutocompleteItem key={choice.id ?? ALL} value={String(choice.id ?? ALL)} label={choice.name} className="py-1.5 pointer-coarse:min-h-11">
              {choice.id !== null && <SubjectMark id={choice.id} />}
              <span class="min-w-0 flex-1 truncate">{choice.id === null ? common.all : choice.name}</span>
              {choice.late > 0 && <span class="size-1.5 shrink-0 rounded-full bg-danger" role="img" aria-label={msg.lateTitle(choice.late)} title={msg.lateTitle(choice.late)} />}
              <span class="num text-[11px] text-fg-3">{choice.topics}</span>
            </AutocompleteItem>
          ))}
        </AutocompleteList>
      </AutocompleteContent>
    </Autocomplete>
  );
}
