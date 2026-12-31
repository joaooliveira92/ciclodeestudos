import { SubjectMark } from './SubjectMark';
import { BookmarkCheck } from 'lucide-preact';
import { EmptyState } from './EmptyState';
import { ChevronDown, TriangleAlert } from 'lucide-preact';
import type { ProgressPatch } from '../db/types';
import { formatDate } from '../domain/date';
import { commitCounter, commitOptionalInteger } from '../domain/parse';
import { isRangeInverted } from '../domain/progress';
import { CommitInput } from './CommitInput';
import { DatePicker } from './DatePicker';
import { Field } from './Field';
import { PanelHeader } from './PanelHeader';
import type { ProgressListProps } from './SubjectProgressTable';
import { common } from '../i18n/common';
import { messages } from '../i18n/locale';

const msg = messages(
  {
    record: 'Registro',
    title: 'Controle de onde parei',
    emptyTitle: 'Nada para registrar ainda',
    emptyText: 'Cadastre as disciplinas para anotar onde parou em cada uma.',
    inverted: 'Há um intervalo invertido',
    lesson: 'Aula',
    pageStart: 'Página início',
    pageEnd: 'Página fim',
    studied: 'CH estudada (min)',
    questionStart: 'Questão inicial',
    questionEnd: 'Questão final',
    badPages: 'Página fim menor que a página início.',
    badQuestions: 'Questão final menor que a questão inicial.',
  },
  {
    record: 'Records',
    title: 'Where I stopped',
    emptyTitle: 'Nothing to record yet',
    emptyText: 'Add your subjects to note where you stopped in each.',
    inverted: 'There is a reversed range',
    lesson: 'Lesson',
    pageStart: 'First page',
    pageEnd: 'Last page',
    studied: 'Time studied (min)',
    questionStart: 'First question',
    questionEnd: 'Last question',
    badPages: 'The last page is lower than the first page.',
    badQuestions: 'The last question is lower than the first question.',
  },
);

interface NumberFieldProps {
  label: string;
  value: number | null;
  warn?: boolean;
  parse: (raw: string) => number | null | undefined;
  onCommit: (value: number | null) => void;
}

function NumberField({ label, value, warn, parse, onCommit }: NumberFieldProps) {
  return (
    <Field label={label}>
      <CommitInput
        class={`field num w-full text-right ${warn ? 'border-warn!' : ''}`}
        inputMode="numeric"
        placeholder="—"
        value={value === null ? '' : String(value)}
        onCommit={(raw) => {
          const next = parse(raw);
          if (next !== undefined) onCommit(next);
        }}
      />
    </Field>
  );
}

const Warning = ({ children }: { children: string }) => (
  <p class="mt-2 flex items-center gap-1.5 text-[11px] text-warn" role="alert">
    <TriangleAlert size={12} aria-hidden="true" />
    {children}
  </p>
);

const fromOne = (raw: string) => commitOptionalInteger(raw, 1);

export function CheckpointControlList({ items, progressOf, onChange }: ProgressListProps) {
  return (
    <section class="panel" aria-labelledby="checkpoint-title">
      <PanelHeader id="checkpoint-title" eyebrow={msg.record} title={msg.title} />
      {items.length === 0 ? (
        <EmptyState icon={BookmarkCheck} title={msg.emptyTitle} action={<a class="btn-primary" href="#ciclo">
            {common.goToCycle}
          </a>}>
          {msg.emptyText}
        </EmptyState>
      ) : (
        <ul class="divide-y divide-line">
          {items.map(({ subject }) => {
            const p = progressOf(subject.id);
            const set = (patch: ProgressPatch) => onChange(subject.id, patch);
            const badPages = isRangeInverted(p.page_start, p.page_end);
            const badQuestions = isRangeInverted(p.question_start, p.question_end);
            return (
              <li key={subject.id} data-row="checkpoint" tabIndex={-1} aria-label={subject.name}>
                {/* Sharing a name makes the browser keep a single subject open. */}
                <details class="group" name="checkpoint">
                  <summary data-primary class="flex cursor-pointer list-none items-center gap-3 px-5 py-3.5 hover:bg-surface [&::-webkit-details-marker]:hidden">
                    <h3 class="min-w-0 flex-1 font-medium break-words">
                      <SubjectMark id={subject.id} class="mr-2" />
                      {subject.name}
                    </h3>
                    {(badPages || badQuestions) && <TriangleAlert size={14} class="text-warn" aria-label={msg.inverted} />}
                    <span class="num text-xs whitespace-nowrap text-fg-2">
                      {msg.lesson} {p.current_lesson}
                      {p.last_studied_on && `, ${formatDate(p.last_studied_on)}`}
                    </span>
                    <ChevronDown size={14} class="text-fg-3 group-open:rotate-180" aria-hidden="true" />
                  </summary>
                  <div class="px-5 pt-1 pb-4">
                    <div class="grid grid-cols-2 items-end gap-3 sm:grid-cols-4">
                      <NumberField label={msg.lesson} value={p.current_lesson} parse={commitCounter} onCommit={(v) => set({ currentLesson: v! })} />
                      <NumberField label={msg.pageStart} value={p.page_start} warn={badPages} parse={fromOne} onCommit={(pageStart) => set({ pageStart })} />
                      <NumberField label={msg.pageEnd} value={p.page_end} warn={badPages} parse={fromOne} onCommit={(pageEnd) => set({ pageEnd })} />
                      <NumberField label={msg.studied} value={p.studied_minutes} parse={commitCounter} onCommit={(v) => set({ studiedMinutes: v! })} />
                      <NumberField label={msg.questionStart} value={p.question_start} warn={badQuestions} parse={fromOne} onCommit={(questionStart) => set({ questionStart })} />
                      <NumberField label={msg.questionEnd} value={p.question_end} warn={badQuestions} parse={fromOne} onCommit={(questionEnd) => set({ questionEnd })} />
                      <Field label={common.date}>
                        <DatePicker label={common.date} value={p.last_studied_on} onChange={(lastStudiedOn) => set({ lastStudiedOn })} />
                      </Field>
                    </div>
                    {badPages && <Warning>{msg.badPages}</Warning>}
                    {badQuestions && <Warning>{msg.badQuestions}</Warning>}
                  </div>
                </details>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
