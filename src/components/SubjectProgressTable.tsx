import { SubjectMark } from './SubjectMark';
import { ListChecks } from 'lucide-preact';
import { EmptyState } from './EmptyState';
import { TriangleAlert } from 'lucide-preact';
import type { ProgressPatch, SubjectProgress } from '../db/types';
import type { CycleItem } from '../domain/calc';
import { commitCounter, commitOptionalInteger } from '../domain/parse';
import { extraLessons, isSegmentFilled, progressRatio, SEGMENTS } from '../domain/progress';
import { CommitInput } from './CommitInput';
import { PanelHeader } from './PanelHeader';
import { SlidingNumber } from './SlidingNumber';

export interface ProgressListProps {
  items: CycleItem[];
  progressOf: (subjectId: number) => SubjectProgress;
  onChange: (subjectId: number, patch: ProgressPatch) => void;
}

const COLUMNS = 'md:grid md:grid-cols-[minmax(0,1.6fr)_4rem_5.5rem_5.5rem_3.5rem_minmax(8rem,1fr)] md:items-center md:gap-3';

/** Caption shown only on narrow screens, where the column headings are hidden. */
const Caption = ({ children }: { children: string }) => <span class="mb-1 block text-xs text-fg-2 md:hidden">{children}</span>;

export function SubjectProgressTable({ items, progressOf, onChange }: ProgressListProps) {
  return (
    <section class="panel" aria-labelledby="progress-title">
      <PanelHeader id="progress-title" eyebrow="Progresso" title="Avanço por disciplina" />
      {items.length === 0 ? (
        <EmptyState icon={ListChecks} title="Nenhuma disciplina com nome" action={<a class="btn-primary" href="#ciclo">
            Ir para o Ciclo Pré
          </a>}>
          O avanço é acompanhado disciplina por disciplina.
        </EmptyState>
      ) : (
        <>
          <div class={`hidden border-b border-line px-5 py-2 text-[11px] text-fg-3 ${COLUMNS}`} aria-hidden="true">
            <span>Disciplina</span>
            <span class="text-right">Minutos</span>
            <span class="text-right">Total de aulas</span>
            <span class="text-right">Aula atual</span>
            <span class="text-right">%</span>
            <span>10% a 100%</span>
          </div>
          <ul class="divide-y divide-line">
            {items.map(({ subject, allocated }) => {
              const progress = progressOf(subject.id);
              const ratio = progressRatio(progress);
              const extra = extraLessons(progress);
              return (
                <li key={subject.id} data-row="progress" tabIndex={-1} class={`grid grid-cols-2 gap-3 px-5 py-3 ${COLUMNS}`}>
                  <span class="col-span-2 font-medium break-words md:col-span-1 md:font-normal">
                    <SubjectMark id={subject.id} class="mr-2" />
                    {subject.name}
                  </span>
                  <span class="md:text-right">
                    <Caption>Minutos</Caption>
                    <span class="num"><SlidingNumber value={allocated === null ? '—' : Math.round(allocated)} /></span>
                  </span>
                  <span>
                    <Caption>Total de aulas</Caption>
                    <CommitInput
                      class="field num w-full text-right"
                      inputMode="numeric"
                      placeholder="—"
                      aria-label={`Total de aulas de ${subject.name}`}
                      value={progress.total_lessons === null ? '' : String(progress.total_lessons)}
                      onCommit={(raw) => {
                        const totalLessons = commitOptionalInteger(raw, 0);
                        if (totalLessons !== undefined) onChange(subject.id, { totalLessons });
                      }}
                    />
                  </span>
                  <span>
                    <Caption>Aula atual</Caption>
                    <CommitInput
                      class={`field num w-full text-right ${extra > 0 ? 'border-warn!' : ''}`}
                      inputMode="numeric"
                      aria-label={`Aula atual de ${subject.name}`}
                      value={String(progress.current_lesson)}
                      onCommit={(raw) => {
                        const currentLesson = commitCounter(raw);
                        if (currentLesson !== undefined) onChange(subject.id, { currentLesson });
                      }}
                    />
                  </span>
                  <span class="num md:text-right">
                    <Caption>%</Caption>
                    <SlidingNumber value={ratio === null ? '—' : `${Math.round(ratio * 100)}%`} />
                  </span>
                  <span
                    class="col-span-2 flex gap-0.5 md:col-span-1"
                    role="img"
                    aria-label={ratio === null ? 'Avanço não disponível' : `Avanço de ${Math.round(ratio * 100)}%`}
                  >
                    {SEGMENTS.map((k) => (
                      <span key={k} data-segment={k} class={`h-2 flex-1 ${isSegmentFilled(ratio, k) ? 'bg-fg' : 'bg-line'}`} />
                    ))}
                  </span>
                  {extra > 0 && (
                    <p class="num col-span-full flex items-center gap-1.5 text-[11px] text-warn">
                      <TriangleAlert size={12} aria-hidden="true" />
                      {extra === 1 ? '1 aula além do total' : `${extra} aulas além do total`}
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
        </>
      )}
    </section>
  );
}
