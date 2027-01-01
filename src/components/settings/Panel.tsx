import type { ComponentChildren } from 'preact';

/** A titled card, the unit every section of the settings is built from. */
export function Panel({ title, hint, aside, class: className = '', children }: {
  title?: string;
  hint?: string;
  aside?: ComponentChildren;
  class?: string;
  children: ComponentChildren;
}) {
  return (
    <div class={`rounded-xl border border-line bg-canvas/60 p-4 sm:p-5 ${className}`}>
      {title && (
        <div class="mb-4 flex flex-wrap items-start justify-between gap-2">
          <div class="min-w-0">
            <h4 class="text-[13px] font-semibold">{title}</h4>
            {hint && <p class="mt-0.5 text-xs text-fg-2">{hint}</p>}
          </div>
          {aside}
        </div>
      )}
      {children}
    </div>
  );
}
