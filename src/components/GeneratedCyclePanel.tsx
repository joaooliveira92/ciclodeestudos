import { CalendarClock } from 'lucide-preact';
import { EmptyState } from './EmptyState';
import { useMemo } from 'preact/hooks';
import { useFlip } from '../state/useFlip';
import type { Config } from '../db/types';
import type { buildCycle } from '../domain/calc';
import { formatDecimal, formatDelta } from '../domain/format';
import type { bySubject } from '../domain/stats';
import { PanelHeader } from './PanelHeader';
import { SlidingNumber } from './SlidingNumber';
import { SubjectCycleRow } from './SubjectCycleRow';
import { Tip } from './Tip';

type Props = Pick<ReturnType<typeof buildCycle>, 'items' | 'totals' | 'minutes'> & {
  config: Config;
  /** The ledger by subject, as `bySubject` returns it. */
  practice: ReturnType<typeof bySubject>;
  onEmphasis: (id: number, emphasis: number) => void;
  /** Takes the subject to the place another one holds. */
  onMove: (id: number, over: number) => void;
};

export function GeneratedCyclePanel({ items, totals, minutes, config, practice, onEmphasis, onMove }: Props) {
  const rows = useFlip<HTMLOListElement>();
  const target = config.target_subject_count;
  const practiceOf = useMemo(() => new Map(practice.map((row) => [row.id, row])), [practice]);

  return (
    <section class="panel flex min-h-0 flex-col lg:grow lg:rounded-none lg:border-y-0 lg:border-r-0" aria-labelledby="generated-title">
      <PanelHeader id="generated-title" eyebrow="Resultado" title="Seu ciclo">
        {target !== null && target !== items.length && (
          <Tip text="Quantidade informada em Duração do Ciclo">
            <span class="num inline-flex items-center gap-2 rounded-full border border-line px-2.5 py-1 text-[11px] text-fg-2">
              <span class="size-1.5 rounded-full bg-warn" aria-hidden="true" />
              <SlidingNumber value={items.length} /> de <SlidingNumber value={target} /> disciplinas preenchidas
            </span>
          </Tip>
        )}
      </PanelHeader>

      {/* Only the rows scroll while the panel is pinned: the title and the totals stay in view. */}
      {items.length === 0 ? (
        <EmptyState icon={CalendarClock} title="Seu ciclo está vazio">
          Cadastre as disciplinas e elas aparecem aqui, com o tempo de cada uma.
        </EmptyState>
      ) : (
        <ol ref={rows} class="cycle-list scroll-fade space-y-1 p-2 pinned:min-h-0 pinned:overflow-y-auto pinned:[scrollbar-width:thin]">
          {items.map(({ subject, allocated }, index) => (
            <li key={subject.id} data-flip={subject.id} class="rise-in" style={{ '--i': Math.min(index, 12) }}>
              <SubjectCycleRow
                subject={subject}
                allocated={allocated}
                config={config}
                done={practiceOf.get(subject.id)!}
                onEmphasis={(emphasis) => onEmphasis(subject.id, emphasis)}
                onMoveUp={index > 0 ? () => onMove(subject.id, items[index - 1].subject.id) : undefined}
                onMoveDown={index < items.length - 1 ? () => onMove(subject.id, items[index + 1].subject.id) : undefined}
              />
            </li>
          ))}
        </ol>
      )}

      {totals !== null && (
        <footer class="mt-auto border-t border-line px-5 py-4">
          <dl class="space-y-1.5">
            <div class="flex justify-between">
              <dt class="text-fg-2">Total alocado</dt>
              <dd class="num"><SlidingNumber value={formatDecimal(totals.total)} /> min</dd>
            </div>
            <div class="flex justify-between">
              <dt class="text-fg-2">Duração do Ciclo</dt>
              <dd class="num"><SlidingNumber value={formatDecimal(Math.round(minutes))} /> min</dd>
            </div>
            <div class="flex justify-between border-t border-line pt-1.5">
              <dt class="text-fg-2">
                <Tip text="Total alocado menos a duração do Ciclo">
                  <span class="underline decoration-dotted underline-offset-4">Diferença</span>
                </Tip>
              </dt>
              <dd class={`num ${totals.delta === 0 ? '' : 'text-warn'}`}><SlidingNumber value={formatDelta(totals.delta)} /></dd>
            </div>
          </dl>
          {totals.hasRoundingGap && <p class="mt-2 text-[11px] text-fg-3">Valores arredondados por disciplina</p>}
        </footer>
      )}
    </section>
  );
}
