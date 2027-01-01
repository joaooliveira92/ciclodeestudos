import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import { HoverCard, HoverCardContent, HoverCardTrigger } from '@/components/ui/hover-card';

interface Props {
  /** Accessible name, when the trigger is only an icon. */
  label?: string;
  class: string;
  trigger: ComponentChildren;
  children: ComponentChildren;
  align?: 'start' | 'center' | 'end';
}

/** An explanation that opens on hover or keyboard focus. Nothing that is only here may be needed to act. */
export function HoverPanel({ label, class: className, trigger, children, align = 'start' }: Props) {
  // Outside a modal <dialog> the panel would be covered by it.
  const [container, setContainer] = useState<Element | undefined>(undefined);
  return (
    <HoverCard onOpenChange={(open: boolean, details: { trigger?: Element }) => open && setContainer(details.trigger?.closest('dialog') ?? undefined)}>
      <HoverCardTrigger delay={150} render={<button type="button" />} className={className} aria-label={label}>
        {trigger}
      </HoverCardTrigger>
      <HoverCardContent
        container={container as HTMLElement | undefined}
        side="top"
        align={align}
        alignOffset={0}
        sideOffset={8}
        className="floating w-80 border border-line-strong bg-panel p-4 text-left text-xs font-normal text-fg-2 shadow-lg"
      >
        {children}
      </HoverCardContent>
    </HoverCard>
  );
}
