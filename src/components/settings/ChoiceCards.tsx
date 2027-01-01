import type { ComponentChildren } from 'preact';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';

export interface Choice<T extends string> {
  value: T;
  label: string;
  hint?: string;
  /** A picture of what choosing it does. */
  preview: ComponentChildren;
  lang?: string;
}

/** One of a few, shown as pictures. Composed like shadcn/ui's "choice card", on its radio group. */
export function ChoiceCards<T extends string>({ label, value, choices, onChange, class: className = 'sm:grid-cols-2' }: {
  label: string;
  value: T;
  choices: Choice<T>[];
  onChange: (value: T) => void;
  class?: string;
}) {
  return (
    <RadioGroup aria-label={label} value={value} onValueChange={(next) => onChange(next as T)} className={`grid gap-3 ${className}`}>
      {choices.map((choice) => (
        <label
          key={choice.value}
          lang={choice.lang}
          class="flex cursor-pointer flex-col overflow-hidden rounded-xl border border-line bg-canvas/60 transition-[border-color,box-shadow] hover:border-line-strong has-data-checked:border-fg has-data-checked:shadow-[0_0_0_1px_var(--fg)]"
        >
          <span class="block border-b border-line bg-surface/60" aria-hidden="true">
            {choice.preview}
          </span>
          <span class="flex items-start justify-between gap-3 p-3">
            <span class="min-w-0">
              <span class="block text-[13px] font-medium">{choice.label}</span>
              {choice.hint && <span class="mt-0.5 block text-xs text-fg-2">{choice.hint}</span>}
            </span>
            <RadioGroupItem value={choice.value} aria-label={choice.label} className="mt-0.5" />
          </span>
        </label>
      ))}
    </RadioGroup>
  );
}
