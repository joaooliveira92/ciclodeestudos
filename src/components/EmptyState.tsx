import type { ComponentChildren, ComponentType } from 'preact';

interface Props {
  icon: ComponentType<{ size?: number; 'aria-hidden'?: 'true' }>;
  title: string;
  children: ComponentChildren;
  /** What to do about it. */
  action?: ComponentChildren;
}

export function EmptyState({ icon: Icon, title, children, action }: Props) {
  return (
    <div class="flex flex-col items-center gap-3 px-5 py-10 text-center">
      <span class="flex size-10 items-center justify-center rounded-md border border-line-strong bg-surface text-fg-2">
        <Icon size={18} aria-hidden="true" />
      </span>
      <div class="max-w-sm">
        <p class="font-semibold">{title}</p>
        <p class="mt-1 text-balance text-fg-2">{children}</p>
      </div>
      {action}
    </div>
  );
}
