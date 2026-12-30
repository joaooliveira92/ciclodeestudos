import { NavigationMenu } from '@base-ui/react/navigation-menu';
import { BookmarkCheck, CalendarClock, ChartColumn, ChevronDown, ListChecks, Table2, UserRound } from 'lucide-preact';
import { EXECUTION_VIEWS, type View } from '../state/useView';

const ENTRIES = {
  execucao: { title: 'Retomada e avanço', description: 'Onde continuar e quanto falta em cada matéria.', Icon: ListChecks },
  registro: { title: 'Controle de onde parei', description: 'Aula, páginas, questões e data por matéria.', Icon: BookmarkCheck },
  estatisticas: { title: 'Estatísticas', description: 'Questões por dia, próximas revisões e áreas.', Icon: ChartColumn },
  perfil: { title: 'Perfil do aluno', description: 'Seus dados, a próxima prova e a CH semanal.', Icon: UserRound },
};

const ITEM =
  'inline-flex h-8 items-center gap-1.5 rounded-md border border-transparent px-3 text-[13px] whitespace-nowrap text-fg-2 hover:border-line-strong hover:text-fg';
const CURRENT = 'border-line-strong bg-surface text-fg';

/** Composed like shadcn/ui's Navigation Menu, on the same Base UI primitive. */
export function MainNav({ current, className = '' }: { current: View; className?: string }) {
  const inExecution = (EXECUTION_VIEWS as readonly View[]).includes(current);

  return (
    <NavigationMenu.Root aria-label="Navegação principal" className={className}>
      <NavigationMenu.List className="flex list-none items-center gap-1">
        <NavigationMenu.Item>
          <NavigationMenu.Link href="#ciclo" active={current === 'ciclo'} closeOnClick className={`${ITEM} ${current === 'ciclo' ? CURRENT : ''}`}>
            <CalendarClock size={14} aria-hidden="true" />
            Ciclo Pré
          </NavigationMenu.Link>
        </NavigationMenu.Item>
        <NavigationMenu.Item>
          <NavigationMenu.Link
            href="#questoes"
            aria-label="Controle de Questões"
            active={current === 'questoes'}
            closeOnClick
            className={`${ITEM} ${current === 'questoes' ? CURRENT : ''}`}
          >
            <Table2 size={14} aria-hidden="true" />
            <span>
              <span class="max-sm:hidden">Controle de </span>Questões
            </span>
          </NavigationMenu.Link>
        </NavigationMenu.Item>
        <NavigationMenu.Item value="execucao">
          <NavigationMenu.Trigger className={`${ITEM} data-[popup-open]:bg-surface data-[popup-open]:text-fg ${inExecution ? CURRENT : ''}`}>
            <ListChecks size={14} aria-hidden="true" />
            Execução
            <NavigationMenu.Icon className="transition-transform duration-200 data-[popup-open]:rotate-180">
              <ChevronDown size={12} aria-hidden="true" />
            </NavigationMenu.Icon>
          </NavigationMenu.Trigger>
          <NavigationMenu.Content className="nav-content w-[min(20rem,calc(100vw-2rem))] p-1">
            <ul>
              {EXECUTION_VIEWS.map((view) => {
                const { title, description, Icon } = ENTRIES[view];
                return (
                  <li key={view}>
                    <NavigationMenu.Link
                      href={`#${view}`}
                      active={current === view}
                      closeOnClick
                      className="flex gap-3 rounded-md p-2.5 hover:bg-surface aria-[current=page]:bg-surface"
                    >
                      <Icon size={16} class="mt-0.5 shrink-0 text-fg-2" aria-hidden="true" />
                      <span>
                        <span class="block text-[13px] font-medium text-fg">{title}</span>
                        <span class="block text-xs text-fg-2">{description}</span>
                      </span>
                    </NavigationMenu.Link>
                  </li>
                );
              })}
            </ul>
          </NavigationMenu.Content>
        </NavigationMenu.Item>
      </NavigationMenu.List>

      <NavigationMenu.Portal>
        <NavigationMenu.Positioner className="z-30" sideOffset={8} align="start" collisionPadding={8}>
          <NavigationMenu.Popup className="nav-popup rounded-lg border border-line-strong bg-panel">
            <NavigationMenu.Viewport />
          </NavigationMenu.Popup>
        </NavigationMenu.Positioner>
      </NavigationMenu.Portal>
    </NavigationMenu.Root>
  );
}
