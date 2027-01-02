/** Which subjects to look at: any number of them, none meaning all. */
import { ChevronsUpDown } from 'lucide-preact';
import { messages } from '../i18n/locale';
import en from '../locales/en-US/components/SubjectPicker';
import pt from '../locales/pt-BR/components/SubjectPicker';
import { SubjectMark } from './SubjectMark';
import { DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuSeparator, DropdownMenuTrigger } from './ui/dropdown-menu';

const msg = messages(en, pt);

interface Props {
  value: number[];
  choices: { id: number; name: string }[];
  onChange: (ids: number[]) => void;
}

export function SubjectPicker({ value, choices, onChange }: Props) {
  const chosen = choices.filter((c) => value.includes(c.id));
  const text = chosen.length === 0 ? msg.all : chosen.length === 1 ? chosen[0].name : msg.count(chosen.length);

  return (
    <div class="w-full sm:w-72">
      <span class="mb-1 block text-xs text-fg-2" aria-hidden="true">{msg.label}</span>
      <DropdownMenu>
        <DropdownMenuTrigger className="field inline-flex w-full cursor-pointer items-center gap-2 text-left" aria-label={`${msg.label}: ${text}`}>
          {chosen.length === 1 && <SubjectMark id={chosen[0].id} />}
          <span class="min-w-0 flex-1 truncate">{text}</span>
          <ChevronsUpDown size={14} class="shrink-0 text-fg-3" aria-hidden="true" />
        </DropdownMenuTrigger>
        <DropdownMenuContent className="max-h-72 bg-panel">
          <DropdownMenuCheckboxItem checked={chosen.length === 0} onCheckedChange={() => onChange([])} className="py-1.5 pointer-coarse:min-h-11">
            {msg.all}
          </DropdownMenuCheckboxItem>
          <DropdownMenuSeparator />
          {choices.map(({ id, name }) => (
            <DropdownMenuCheckboxItem
              key={id}
              checked={value.includes(id)}
              onCheckedChange={(checked: boolean) => onChange(checked ? [...value, id] : value.filter((v) => v !== id))}
              className="py-1.5 pointer-coarse:min-h-11"
            >
              <SubjectMark id={id} />
              <span class="min-w-0 flex-1 truncate">{name}</span>
            </DropdownMenuCheckboxItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
