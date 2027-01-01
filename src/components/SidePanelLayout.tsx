import type { ComponentChildren } from 'preact';

interface Props {
  /** The left column. */
  children: ComponentChildren;
  side: ComponentChildren;
  sideId?: string;
}

/**
 * Two columns, the right one a panel that reaches the top bar, the window's edge and the timer bar,
 * so the left column takes the padding and stays in line with the top bar. The panel itself brings
 * `SIDE_PANEL`.
 */
export function SidePanelLayout({ children, side, sideId }: Props) {
  return (
    <main class="shell grid gap-6 py-6 sm:py-10 lg:max-w-none lg:grid-cols-12 lg:items-start lg:py-0 lg:pr-0 lg:pl-[max(1.5rem,calc((100%-80rem)/2+1.5rem))]">
      <div class="min-w-0 space-y-6 lg:col-span-7 lg:py-10">{children}</div>
      <aside id={sideId} class="min-w-0 scroll-mt-20 lg:col-span-5 lg:flex lg:min-h-[calc(100dvh-3.5rem-1px-var(--timer-h,0px))] lg:flex-col lg:self-stretch pinned:sticky pinned:top-[calc(3.5rem+1px)] pinned:h-[calc(100dvh-3.5rem-1px-var(--timer-h,0px))] pinned:self-start">
        {side}
      </aside>
    </main>
  );
}

export const SIDE_PANEL = 'panel flex min-h-0 flex-col lg:grow lg:rounded-none lg:border-y-0 lg:border-r-0';
