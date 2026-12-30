import type { ComponentChildren } from 'preact';

interface Props {
  id: string;
  eyebrow: string;
  title: string;
  children?: ComponentChildren;
}

export function PanelHeader({ id, eyebrow, title, children }: Props) {
  return (
    <header class="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
      <div>
        <p class="text-[11px] font-medium tracking-wider text-fg-3 uppercase">{eyebrow}</p>
        <h2 id={id} class="mt-0.5 text-[15px] font-semibold">
          {title}
        </h2>
      </div>
      {children}
    </header>
  );
}
