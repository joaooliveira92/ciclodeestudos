import type { ComponentChildren, VNode } from 'preact';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';

/** A short note on hover or keyboard focus. Nothing that is only here may be needed to act. */
export function Tip({ text, children }: { text: ComponentChildren; children: VNode }) {
  return (
    <Tooltip>
      <TooltipTrigger render={children as any} />
      <TooltipContent>{text}</TooltipContent>
    </Tooltip>
  );
}
