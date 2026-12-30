import { CalendarClock, ListChecks } from 'lucide-preact';
import type { View } from '../state/useView';

const TABS = [
  { view: 'ciclo', label: 'Ciclo Pré', Icon: CalendarClock },
  { view: 'execucao', label: 'Execução', Icon: ListChecks },
] as const;

export function ViewTabs({ current, class: className = '' }: { current: View; class?: string }) {
  return (
    <nav class={`gap-1 ${className}`} aria-label="Etapas">
      {TABS.map(({ view, label, Icon }) => (
        <a
          key={view}
          href={`#${view}`}
          aria-current={view === current ? 'page' : undefined}
          class="inline-flex h-8 items-center gap-1.5 rounded-md border border-transparent px-3 text-[13px] whitespace-nowrap text-fg-2 hover:border-line-strong hover:text-fg aria-[current=page]:border-line-strong aria-[current=page]:bg-surface aria-[current=page]:text-fg"
        >
          <Icon size={14} aria-hidden="true" />
          {label}
        </a>
      ))}
    </nav>
  );
}
