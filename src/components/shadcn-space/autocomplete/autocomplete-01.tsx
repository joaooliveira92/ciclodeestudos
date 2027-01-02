/** Autocomplete 01 (shadcn-space), turned from a framework search into the topic filter of the question control. */
import { normalize } from '../../../domain/catalog';
import { messages } from '../../../i18n/locale';
import en from '../../../locales/en-US/components/shadcn-space/autocomplete/autocomplete-01';
import pt from '../../../locales/pt-BR/components/shadcn-space/autocomplete/autocomplete-01';
import {
  Autocomplete,
  AutocompleteContent,
  AutocompleteEmpty,
  AutocompleteGroup,
  AutocompleteGroupLabel,
  AutocompleteInput,
  AutocompleteItem,
  AutocompleteList,
  AutocompleteSeparator,
} from '../../ui/autocomplete';

const msg = messages(en, pt);

export interface TopicGroup {
  /** Heading over the names; none when they are all of one subject. */
  label?: string;
  names: string[];
}

interface Props {
  /** What the list below is filtered by: free text, not only one of the names. */
  value: string;
  groups: TopicGroup[];
  onChange: (value: string) => void;
  placeholder: string;
  'aria-label': string;
}

export default function Autocomplete01({ value, groups, onChange, placeholder, ...rest }: Props) {
  const query = normalize(value);
  const shown = groups
    .map((group) => ({ ...group, names: group.names.filter((name) => normalize(name).includes(query)) }))
    .filter((group) => group.names.length > 0);

  return (
    <Autocomplete inputValue={value} onInputValueChange={onChange}>
      <AutocompleteInput
        type="search"
        data-cmd="filter"
        aria-label={rest['aria-label']}
        placeholder={placeholder}
        autocomplete="off"
        className="h-9 rounded-md bg-canvas pointer-coarse:min-h-11"
      />
      <AutocompleteContent className="bg-panel">
        <AutocompleteList className="max-h-72">
          {shown.length === 0 && <AutocompleteEmpty>{msg.none}</AutocompleteEmpty>}
          {shown.map((group, i) => (
            <AutocompleteGroup key={group.label ?? ''} aria-label={group.label}>
              {i > 0 && <AutocompleteSeparator />}
              {group.label && <AutocompleteGroupLabel>{group.label}</AutocompleteGroupLabel>}
              {group.names.map((name, j) => (
                // By position: two subjects may share a name, and a name has spaces, which an id may not.
                <AutocompleteItem key={name} value={`${i}-${j}`} label={name}>
                  {name}
                </AutocompleteItem>
              ))}
            </AutocompleteGroup>
          ))}
        </AutocompleteList>
      </AutocompleteContent>
    </Autocomplete>
  );
}
