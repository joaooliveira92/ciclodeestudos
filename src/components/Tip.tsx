import type { ComponentChildren, VNode } from 'preact';
import { useState } from 'preact/hooks';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';

/** A short note on hover or keyboard focus. Nothing that is only here may be needed to act. */
export function Tip({ text, children }: { text: ComponentChildren; children: VNode }) {
  // Outside a modal <dialog> the note would be covered by it.
  const [container, setContainer] = useState<Element | undefined>(undefined);
  return (
    <Tooltip onOpenChange={(open: boolean, details: { trigger?: Element }) => open && setContainer(details.trigger?.closest('dialog') ?? undefined)}>
      <TooltipTrigger render={children as any} />
      <TooltipContent container={container as HTMLElement | undefined}>{text}</TooltipContent>
    </Tooltip>
  );
}
