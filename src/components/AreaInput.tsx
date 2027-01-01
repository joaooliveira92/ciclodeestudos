import { Autocomplete } from '@base-ui/react/autocomplete';
import { useState } from 'preact/hooks';
import { Input } from '@/components/ui/input';

interface Props {
  id: string;
  className: string;
  placeholder: string;
  required?: boolean;
  'aria-invalid'?: boolean;
  'aria-describedby'?: string;
  value: string;
  onChange: (value: string) => void;
  suggestions: string[];
}

/** A text field that suggests: any text is taken, and the list goes away when nothing in it matches. */
export function AreaInput({ value, onChange, suggestions, ...input }: Props) {
  const [open, setOpen] = useState(false);
  const typed = value.trim().toLocaleLowerCase();
  // A listed name already in the field shows the whole list again, to pick another.
  const found = suggestions.includes(value) ? suggestions : suggestions.filter((name) => name.toLocaleLowerCase().includes(typed));
  return (
    <Autocomplete.Root items={found} mode="none" openOnInputClick open={open && found.length > 0} onOpenChange={setOpen} value={value} onValueChange={onChange}>
      <Autocomplete.Input render={<Input {...input} />} />
      <Autocomplete.Portal>
        <Autocomplete.Positioner sideOffset={4} className="isolate z-50">
          <Autocomplete.Popup className="max-h-(--available-height) w-(--anchor-width) overflow-y-auto rounded-lg bg-popover p-1 text-sm text-popover-foreground shadow-md ring-1 ring-foreground/10">
            <Autocomplete.List>
              {(name: string) => (
                <Autocomplete.Item key={name} value={name} className="cursor-pointer rounded-md px-2 py-1.5 outline-none data-highlighted:bg-accent data-highlighted:text-accent-foreground pointer-coarse:py-2.5">
                  {name}
                </Autocomplete.Item>
              )}
            </Autocomplete.List>
          </Autocomplete.Popup>
        </Autocomplete.Positioner>
      </Autocomplete.Portal>
    </Autocomplete.Root>
  );
}
