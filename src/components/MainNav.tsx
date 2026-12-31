import { ACTIVITY_FORMS, ACTIVITY_VIEWS, PROGRESS_VIEWS, type View } from '../state/useView';
import { useThumb } from '../state/useThumb';
import { preloadView } from '../views';

interface Section {
  label: string;
  /** Read out in place of `label`, where the short one needs context. */
  name?: string;
  /** The pages shown as tabs; the first is where the section opens. */
  tabs: readonly (readonly [View, string])[];
  /** Pages of the section that have no tab. */
  also?: readonly View[];
}

const TAB_LABELS: Record<(typeof ACTIVITY_VIEWS | typeof PROGRESS_VIEWS)[number], string> = {
  atividades: 'Calendário',
  historico: 'Histórico',
  acompanhamento: 'Acompanhamento',
  anual: 'Visão anual',
  execucao: 'Retomada e avanço',
  registro: 'Onde parei',
};

const tabsOf = (views: readonly (keyof typeof TAB_LABELS)[]) => views.map((view) => [view, TAB_LABELS[view]] as const);

const SECTIONS: readonly Section[] = [
  { label: 'Ciclo Pré', tabs: [['ciclo', 'Ciclo Pré']] },
  { label: 'Questões', name: 'Controle de Questões', tabs: [['questoes', 'Assuntos'], ['estatisticas', 'Estatísticas'], ['simulados', 'Simulados']] },
  { label: 'Atividades', tabs: tabsOf(ACTIVITY_VIEWS), also: ACTIVITY_FORMS },
  { label: 'Progresso', tabs: tabsOf(PROGRESS_VIEWS) },
];

const holds = (section: Section, view: View) =>
  section.tabs.some(([tab]) => tab === view) || !!section.also?.includes(view);

/**
 * The link to a page, fetching its code as soon as the pointer or focus reaches it.
 * A plain mouse press opens it without waiting for the button to come up.
 */
const linkTo = (view: View) => ({
  href: `#${view}`,
  'data-cmd': `go-${view}`,
  onPointerEnter: () => preloadView(view),
  onFocus: () => preloadView(view),
  onPointerDown: (e: PointerEvent) => {
    const plain = e.button === 0 && !(e.ctrlKey || e.metaKey || e.shiftKey || e.altKey);
    // Touch waits for the click, so that a swipe over a link still scrolls.
    if (plain && e.pointerType === 'mouse') location.hash = view;
  },
});

const ITEM =
  'inline-flex h-8 pointer-coarse:h-11 items-center rounded-md border border-transparent px-3 max-sm:px-2.5 text-[13px] whitespace-nowrap hover:text-fg';

/** The top bar's links: one per section, none of which opens a menu. */
export function MainNav({ current, className = '' }: { current: View; className?: string }) {
  const thumb = useThumb<HTMLUListElement>();
  return (
    <nav aria-label="Navegação principal" class={className}>
      <ul ref={thumb.ref} class="thumbed flex list-none items-center gap-1">
        {SECTIONS.map((section) => {
          const [first] = section.tabs[0];
          const inside = holds(section, current);
          return (
            <li key={first}>
              <a
                {...linkTo(first)}
                class={`${ITEM} ${inside ? 'text-fg' : 'text-fg-2'}`}
                aria-label={section.name}
                aria-current={current === first ? 'page' : inside ? 'true' : undefined}
                data-thumb={inside || undefined}
              >
                {section.label}
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** The pages of the open section, above its content. */
export function SectionTabs({ current }: { current: View }) {
  const section = SECTIONS.find((s) => holds(s, current));
  if (!section || section.tabs.length < 2) return null;
  return (
    <nav aria-label={`Páginas de ${section.label}`} class="-mt-3 overflow-x-auto border-b border-line sm:-mt-6">
      <ul class="flex list-none gap-5">
        {section.tabs.map(([view, label]) => (
          <li key={view}>
            <a
              {...linkTo(view)}
              class="-mb-px flex h-9 pointer-coarse:h-11 items-center border-b-2 border-transparent text-[13px] whitespace-nowrap text-fg-2 hover:text-fg aria-[current=page]:border-fg aria-[current=page]:text-fg"
              aria-current={current === view ? 'page' : undefined}
            >
              {label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
