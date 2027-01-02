import type { ComponentChildren } from 'preact';
import { Info } from 'lucide-preact';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';

/**
 * An "i" beside a label that explains it. A popover rather than a tooltip, so that a tap opens it too;
 * it also opens on hover.
 */
export function Hint({ label, text }: { label: string; text: ComponentChildren }) {
  return (
    <Popover>
      <PopoverTrigger
        openOnHover
        delay={150}
        type="button"
        aria-label={label}
        className="inline-flex size-6 shrink-0 cursor-help items-center justify-center rounded-md text-fg-3 outline-none transition-colors hover:bg-surface hover:text-fg focus-visible:ring-3 focus-visible:ring-ring/50 data-popup-open:text-fg pointer-coarse:size-11 pointer-coarse:-my-3"
      >
        <Info size={14} aria-hidden="true" />
      </PopoverTrigger>
      <PopoverContent side="top" initialFocus={false} className="w-fit max-w-64 text-xs leading-relaxed">
        {text}
      </PopoverContent>
    </Popover>
  );
}
