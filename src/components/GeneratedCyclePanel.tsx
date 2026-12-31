import { SubjectMark } from './SubjectMark';
import { CalendarClock, CircleAlert } from 'lucide-preact';
import { EmptyState } from './EmptyState';
import { useMemo } from 'preact/hooks';
import { useFlip } from '../state/useFlip';
import { useTone } from '../state/target';
import type { Config } from '../db/types';
import { isOutOfBand, type buildCycle } from '../domain/calc';
import { formatDecimal, formatDelta, formatEmphasis, formatHoursMinutes } from '../domain/format';
import { formatAccuracy } from '../domain/questions';
import type { bySubject } from '../domain/stats';
import { PanelHeader } from './PanelHeader';
import { SlidingNumber } from './SlidingNumber';

type Props = Pick<ReturnType<typeof buildCycle>, 'items' | 'totals' | 'minutes'> & {
  config: Config;
  /** The ledger by subject, as `bySubject` returns it. */
  practice: ReturnType<typeof bySubject>;
};

export function GeneratedCyclePanel({ items, totals, minutes, config, practice }: Props) {
  const tone = useTone();
  const rows = useFlip<HTMLOListElement>();
  const target = config.target_subject_count;
  const practiceOf = useMemo(() => new Map(practice.map((row) => [row.id, row])), [practice]);

  return (
    <section class="panel flex min-h-0 flex-col lg:grow lg:rounded-none lg:border-y-0 lg:border-r-0" aria-labelledby="generated-title">
      <PanelHeader id="generated-title" eyebrow="Resultado" title="Seu ciclo">
        {target !== null && target !== items.length && (
          <span class="num inline-flex items-center gap-2 rounded-full border border-line px-2.5 py-1 text-[11px] text-fg-2">
            <span class="size-1.5 rounded-full bg-warn" aria-hidden="true" />
            <SlidingNumber value={items.length} /> de <SlidingNumber value={target} /> matérias preenchidas
          </span>
        )}
      </PanelHeader>

      {/* Only the rows scroll while the panel is pinned: the title and the totals stay in view. */}
      {items.length === 0 ? (
        <EmptyState icon={CalendarClock} title="Seu ciclo está vazio">
          Cadastre as matérias e elas aparecem aqui, com o tempo de cada uma.
        </EmptyState>
      ) : (
        <ol ref={rows} class="scroll-fade space-y-1 p-2 pinned:min-h-0 pinned:overflow-y-auto pinned:[scrollbar-width:thin]">
          {items.map(({ subject, allocated }, index) => {
            const rounded = allocated === null ? null : Math.round(allocated);
            const outOfBand = allocated !== null && isOutOfBand(allocated, config);
            const extra = rounded === null ? null : formatHoursMinutes(rounded);
            const done = practiceOf.get(subject.id)!;
            return (
              <li key={subject.id} data-flip={subject.id} class="rise-in" style={{ '--i': Math.min(index, 12) }}>
                {/* The whole card opens the subject's questions, as a thread card opens its thread. */}
                <a class="block rounded-md px-3 py-2 transition-colors hover:bg-surface focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-inset" href={`#questoes/${subject.id}`}>
                  <span class="flex min-h-5 flex-wrap items-center justify-between gap-x-3 text-xs text-fg-2">
                    <span class="flex items-center gap-2">
                      <SubjectMark id={subject.id} />
                      <span class="num">
                        Peso <SlidingNumber value={formatEmphasis(subject.emphasis)} />x
                      </span>
                    </span>
                    {outOfBand && (
                      <span class="num rise-in inline-flex items-center gap-1 font-medium text-warn">
                        <CircleAlert class="size-3.5 shrink-0" aria-hidden="true" />
                        Fora da faixa de {config.ideal_min_minutes}–{config.ideal_max_minutes} min
                      </span>
                    )}
                  </span>
                  <span class="mt-1 flex items-baseline gap-3">
                    <span class="min-w-0 flex-1 break-words font-medium">{subject.name}</span>
                    <span class="num shrink-0 text-right">
                      {extra && <span class="mr-2 text-xs text-fg-3"><SlidingNumber value={extra} /></span>}
                      {rounded === null ? <span class="text-fg-3">—</span> : <SlidingNumber value={`${formatDecimal(rounded)} min`} />}
                    </span>
                  </span>
                  <span class="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-fg-2">
                    {done.topics === 0 ? (
                      'Registrar questões →'
                    ) : (
                      <>
                        <span class="num">
                          <SlidingNumber value={done.topics} /> {done.topics === 1 ? 'assunto' : 'assuntos'} · <SlidingNumber value={formatDecimal(done.total)} /> questões
                        </span>
                        {done.late > 0 && <span class="text-danger"><SlidingNumber value={done.late} /> com atraso</span>}
                        {done.accuracy !== null && <span class={`num ml-auto ${tone(done.accuracy)}`}><SlidingNumber value={formatAccuracy(done.accuracy)} /></span>}
                      </>
                    )}
                  </span>
                </a>
              </li>
            );
          })}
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
              <dt class="text-fg-2">Diferença</dt>
              <dd class={`num ${totals.delta === 0 ? '' : 'text-warn'}`}><SlidingNumber value={formatDelta(totals.delta)} /></dd>
            </div>
          </dl>
          {totals.hasRoundingGap && <p class="mt-2 text-[11px] text-fg-3">Valores arredondados por matéria</p>}
        </footer>
      )}
    </section>
  );
}
