import { useRef, useState } from 'preact/hooks';
import { Select, SelectContent, SelectGroup, SelectItem, SelectSeparator, SelectTrigger, SelectValue } from './ui/select';

export interface SelectOption {
  value: string;
  label: string;
}

interface Props {
  value: string;
  options: SelectOption[];
  /** Entries that do something instead of being chosen, listed apart from the options. */
  actions?: SelectOption[];
  onChange: (value: string) => void;
  disabled?: boolean;
  class?: string;
  /** Needed only where no wrapping label names the control. */
  'aria-label'?: string;
}

/** The app's select, laid out as in `@shadcn-space/select-15`: a list under the field, in groups. */
export function SelectMenu({ value, options, actions = [], onChange, disabled, class: className = 'field w-full', ...rest }: Props) {
  const root = useRef<HTMLSpanElement>(null);
  // Outside a modal <dialog> the list would be covered and inert.
  const [container, setContainer] = useState<HTMLElement | undefined>(undefined);
  const item = (o: SelectOption) => (
    <SelectItem key={o.value} value={o.value}>
      {o.label}
    </SelectItem>
  );

  return (
    <span ref={root} class="contents">
      <Select
        items={[...options, ...actions]}
        value={value}
        disabled={disabled}
        onValueChange={(next: string | null) => next !== null && onChange(next)}
        onOpenChange={(open: boolean) => open && setContainer(root.current?.closest('dialog') ?? undefined)}
      >
        <SelectTrigger className={className} {...rest}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent container={container} align="start" alignItemWithTrigger={false}>
          <SelectGroup>{options.map(item)}</SelectGroup>
          {actions.length > 0 && (
            <>
              <SelectSeparator />
              <SelectGroup>{actions.map(item)}</SelectGroup>
            </>
          )}
        </SelectContent>
      </Select>
    </span>
  );
}
