import { BookmarkCheck, CalendarClock, CalendarDays, History, ChartColumn, ChartColumnStacked, Clock, ChevronDown, ListChecks, Table2, UserRound } from 'lucide-preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { ACTIVITY_FORMS, ACTIVITY_VIEWS, EXECUTION_VIEWS, type View } from '../state/useView';
import { useThumb } from '../state/useThumb';
import { preloadView } from '../views';

const ENTRIES = {
  execucao: { title: 'Retomada e avanço', description: 'Onde continuar e quanto falta em cada matéria.', Icon: ListChecks },
  atividades: { title: 'Calendário', description: 'Os dias estudados e o tempo de cada um.', Icon: CalendarDays },
  historico: { title: 'Histórico', description: 'As atividades por dia, com filtros.', Icon: History },
  acompanhamento: { title: 'Acompanhamento', description: 'Tempo de estudo e linha do tempo.', Icon: ChartColumnStacked },
  registro: { title: 'Controle de onde parei', description: 'Aula, páginas, questões e data por matéria.', Icon: BookmarkCheck },
  estatisticas: { title: 'Estatísticas', description: 'Questões por dia, próximas revisões e áreas.', Icon: ChartColumn },
  perfil: { title: 'Perfil do aluno', description: 'Seus dados, a próxima prova e a CH semanal.', Icon: UserRound },
};

const ITEM =
  'inline-flex h-8 pointer-coarse:h-11 items-center gap-1.5 rounded-md border border-transparent px-3 max-sm:px-2 text-[13px] whitespace-nowrap text-fg-2 hover:border-line-strong hover:text-fg';
/** The frame and fill come from the highlight that slides between entries. */
const CURRENT = 'text-fg';

const HOVER_CLOSE_MS = 150;

/**
 * The link to a page, fetching its code as soon as the pointer or focus reaches it.
 * A plain mouse press opens it without waiting for the button to come up.
 */
const linkTo = (view: View, current: View) => ({
  href: `#${view}`,
  'data-cmd': `go-${view}`,
  'aria-current': current === view ? ('page' as const) : undefined,
  onPointerEnter: () => preloadView(view),
  onFocus: () => preloadView(view),
  onPointerDown: (e: PointerEvent) => {
    const plain = e.button === 0 && !(e.ctrlKey || e.metaKey || e.shiftKey || e.altKey);
    // Touch waits for the click, so that a swipe over a link still scrolls.
    if (plain && e.pointerType === 'mouse') location.hash = view;
  },
});

interface MenuProps {
  current: View;
  label: string;
  Icon: typeof Clock;
  views: readonly (keyof typeof ENTRIES)[];
  /** Pages under this menu that it doesn't list. */
  also?: readonly View[];
}

/** A disclosure: the button shows its links on hover or click. */
function Menu({ current, label, Icon: MenuIcon, views, also = [] }: MenuProps) {
  const [open, setOpen] = useState(false);
  const hovering = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const item = useRef<HTMLLIElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const inside = [...views, ...also].includes(current);
  const hover = useThumb<HTMLUListElement>();
  const popup = hover.ref;
  const mark = (target: EventTarget | null) => {
    const item = (target as HTMLElement).closest('a');
    if (!item) return;
    popup.current!.querySelector('[data-thumb]')?.removeAttribute('data-thumb');
    item.setAttribute('data-thumb', '');
    hover.place();
  };

  const close = () => {
    hovering.current = false;
    setOpen(false);
  };

  useEffect(() => () => clearTimeout(timer.current), []);

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      if (!item.current!.contains(e.target as Node)) close();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (item.current!.contains(document.activeElement)) trigger.current!.focus();
      close();
    };
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  useLayoutEffect(() => {
    if (!open) return;
    popup.current!.querySelector('[data-thumb]')?.removeAttribute('data-thumb');
    popup.current!.querySelector('[aria-current="page"]')?.setAttribute('data-thumb', '');
    delete popup.current!.dataset.placed;
    hover.place();
  }, [open]);

  // Under the button, pulled left as far as needed to stay on screen.
  useLayoutEffect(() => {
    if (!open) return;
    const list = popup.current!;
    const overflow = item.current!.getBoundingClientRect().left + list.offsetWidth + 8 - document.documentElement.clientWidth;
    list.style.left = `${Math.min(0, -overflow)}px`;
  }, [open]);

  return (
    <li
      ref={item}
      class="relative"
      onPointerEnter={(e) => {
        if (e.pointerType !== 'mouse') return;
        clearTimeout(timer.current);
        if (!open) {
          hovering.current = true;
          setOpen(true);
        }
      }}
      onPointerLeave={(e) => {
        if (e.pointerType === 'mouse') timer.current = setTimeout(close, HOVER_CLOSE_MS);
      }}
      onFocusOut={(e) => {
        if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget as Node)) close();
      }}
    >
      <button
        ref={trigger}
        type="button"
        class={`${ITEM} ${open ? 'bg-surface text-fg' : ''} ${inside ? CURRENT : ''}`}
        aria-expanded={open}
        data-tip={open ? undefined : views.map((view) => `go-${view}`).join(' ')}
        data-thumb={inside || undefined}
        onClick={() => {
          // A click on a menu the pointer just opened keeps it open.
          setOpen(hovering.current || !open);
          hovering.current = false;
        }}
        onPointerEnter={() => preloadView(views[0])}
        onFocus={() => preloadView(views[0])}
      >
        <MenuIcon size={14} class="max-sm:hidden" aria-hidden="true" />
        {label}
        <ChevronDown size={12} class={`transition-transform duration-200 ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
      </button>
      {(
        <ul
          ref={popup}
          data-open={open || undefined}
          inert={!open}
          onPointerOver={(e) => mark(e.target)}
          onFocusIn={(e) => mark(e.target)}
          class="popup thumbed absolute! top-full z-30 mt-2 w-[min(20rem,calc(100vw-1rem))] origin-top-left rounded-lg border border-line-strong bg-panel p-1"
        >
          {views.map((view) => {
            const { title, description, Icon } = ENTRIES[view];
            return (
              <li key={view}>
                <a {...linkTo(view, current)} class="group flex gap-3 rounded-md p-2.5" onClick={close}>
                  <Icon size={16} class="mt-0.5 shrink-0 text-fg-2 group-hover:translate-x-0.5 group-hover:text-fg" aria-hidden="true" />
                  <span>
                    <span class="block text-[13px] font-medium text-fg">{title}</span>
                    <span class="block text-xs text-fg-2">{description}</span>
                  </span>
                </a>
              </li>
            );
          })}
        </ul>
      )}
    </li>
  );
}

export function MainNav({ current, className = '' }: { current: View; className?: string }) {
  const thumb = useThumb<HTMLUListElement>();
  return (
    <nav aria-label="Navegação principal" class={className}>
      <ul ref={thumb.ref} class="thumbed flex list-none items-center gap-1">
        <li>
          <a {...linkTo('ciclo', current)} data-thumb={current === 'ciclo' || undefined} class={`${ITEM} ${current === 'ciclo' ? CURRENT : ''}`}>
            <CalendarClock size={14} class="max-sm:hidden" aria-hidden="true" />
            Ciclo Pré
          </a>
        </li>
        <li>
          <a {...linkTo('questoes', current)} data-thumb={current === 'questoes' || undefined} aria-label="Controle de Questões" class={`${ITEM} ${current === 'questoes' ? CURRENT : ''}`}>
            <Table2 size={14} class="max-sm:hidden" aria-hidden="true" />
            <span>
              <span class="max-sm:hidden">Controle de </span>Questões
            </span>
          </a>
        </li>
        <Menu current={current} label="Atividades" Icon={Clock} views={ACTIVITY_VIEWS} also={ACTIVITY_FORMS} />
        <Menu current={current} label="Execução" Icon={ListChecks} views={EXECUTION_VIEWS} />
      </ul>
    </nav>
  );
}
