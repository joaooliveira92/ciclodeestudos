import { CalendarClock } from 'lucide-preact';
import { EmptyState } from './EmptyState';
import { useMemo } from 'preact/hooks';
import { useTone } from '../state/target';
import type { Config } from '../db/types';
import { isOutOfBand, type buildCycle } from '../domain/calc';
import { formatDecimal, formatDelta, formatEmphasis, formatHoursMinutes } from '../domain/format';
import { formatAccuracy } from '../domain/questions';
import type { bySubject } from '../domain/stats';
import { PanelHeader } from './PanelHeader';

type Props = Pick<ReturnType<typeof buildCycle>, 'items' | 'totals' | 'minutes'> & {
  config: Config;
  /** The ledger by subject, as `bySubject` returns it. */
  practice: ReturnType<typeof bySubject>;
};

export function GeneratedCyclePanel({ items, totals, minutes, config, practice }: Props) {
  const tone = useTone();
  const target = config.target_subject_count;
  const practiceOf = useMemo(() => new Map(practice.map((row) => [row.id, row])), [practice]);

  return (
    <section class="panel" aria-labelledby="generated-title">
      <PanelHeader id="generated-title" eyebrow="Resultado" title="Seu ciclo">
        {target !== null && target !== items.length && (
          <span class="num inline-flex items-center gap-2 rounded-full border border-line px-2.5 py-1 text-[11px] text-fg-2">
            <span class="size-1.5 rounded-full bg-warn" aria-hidden="true" />
            {items.length} de {target} matérias preenchidas
          </span>
        )}
      </PanelHeader>

      {items.length === 0 ? (
        <EmptyState icon={CalendarClock} title="Seu ciclo está vazio">
          Cadastre as matérias e elas aparecem aqui, com o tempo de cada uma.
        </EmptyState>
      ) : (
        <ol class="divide-y divide-line">
          {items.map(({ subject, allocated }, index) => {
            const rounded = allocated === null ? null : Math.round(allocated);
            const outOfBand = allocated !== null && isOutOfBand(allocated, config);
            const extra = rounded === null ? null : formatHoursMinutes(rounded);
            const done = practiceOf.get(subject.id)!;
            return (
              <li key={subject.id} class="rise-in px-5 py-3" style={{ '--i': Math.min(index, 12) }}>
                <div class="flex items-center gap-3">
                  {allocated !== null && (
                    <span class={`size-1.5 shrink-0 rounded-full transition-colors duration-500 ${outOfBand ? 'bg-warn' : 'bg-ok'}`} aria-hidden="true" />
                  )}
                  {/* The emphasis follows the name, leaving it the whole row's width on phones. */}
                  <span class="min-w-0 flex-1 break-words">
                    {subject.name}{' '}
                    <span class="num ml-1 inline-block rounded-full border border-line px-2 text-[11px] text-fg-2">
                      {formatEmphasis(subject.emphasis)}x
                    </span>
                  </span>
                  <span class="num w-20 text-right">
                    <span key={rounded} class="value-swap">
                      {rounded === null ? <span class="text-fg-3">—</span> : `${formatDecimal(rounded)} min`}
                    </span>
                    {extra && <span class="block text-[11px] text-fg-3">{extra}</span>}
                  </span>
                </div>
                {allocated !== null && (
                  <div class="mt-2 h-0.5 bg-line" aria-hidden="true">
                    <div
                      class={`meter h-full ${outOfBand ? 'bg-warn' : 'bg-fg'}`}
                      style={{ width: `${Math.min(100, (allocated / config.ideal_max_minutes) * 100)}%` }}
                    />
                  </div>
                )}
                {outOfBand && (
                  <p class="num rise-in mt-1.5 text-[11px] text-warn">
                    Fora da faixa de {config.ideal_min_minutes}–{config.ideal_max_minutes} min
                  </p>
                )}
                <a class="mt-1.5 flex items-center gap-2 text-[11px] text-fg-2 hover:text-fg" href={`#questoes/${subject.id}`}>
                  {done.topics === 0 ? (
                    'Registrar questões →'
                  ) : (
                    <>
                      <span class="num">
                        {done.topics} {done.topics === 1 ? 'assunto' : 'assuntos'} · {formatDecimal(done.total)} questões
                      </span>
                      {done.accuracy !== null && <span class={`num ${tone(done.accuracy)}`}>{formatAccuracy(done.accuracy)}</span>}
                      {done.late > 0 && <span class="text-danger">{done.late} com atraso</span>}
                      <span aria-hidden="true">→</span>
                    </>
                  )}
                </a>
              </li>
            );
          })}
        </ol>
      )}

      {totals !== null && (
        <footer class="border-t border-line px-5 py-4">
          <dl class="space-y-1.5">
            <div class="flex justify-between">
              <dt class="text-fg-2">Total alocado</dt>
              <dd key={totals.total} class="num value-swap">{formatDecimal(totals.total)} min</dd>
            </div>
            <div class="flex justify-between">
              <dt class="text-fg-2">Duração do Ciclo</dt>
              <dd key={Math.round(minutes)} class="num value-swap">{formatDecimal(Math.round(minutes))} min</dd>
            </div>
            <div class="flex justify-between border-t border-line pt-1.5">
              <dt class="text-fg-2">Diferença</dt>
              <dd key={totals.delta} class={`num value-swap ${totals.delta === 0 ? '' : 'text-warn'}`}>{formatDelta(totals.delta)}</dd>
            </div>
          </dl>
          {totals.hasRoundingGap && <p class="mt-2 text-[11px] text-fg-3">Valores arredondados por matéria</p>}
        </footer>
      )}
    </section>
  );
}
