import { SkipForward } from 'lucide-preact';
import type { CursorPatch, StudyCursor } from '../db/types';
import type { CycleItem } from '../domain/calc';
import { commitDate, formatDate } from '../domain/date';
import { blockTime } from '../domain/progress';
import { commitCounter } from '../domain/parse';
import { CommitInput } from './CommitInput';
import { Field } from './Field';
import { PanelHeader } from './PanelHeader';

interface Props {
  cursor: StudyCursor;
  items: CycleItem[];
  onChange: (patch: CursorPatch) => void;
  onAdvance: () => void;
}

interface SelectProps {
  value: number | null;
  items: CycleItem[];
  onSelect: (id: number | null) => void;
}

function SubjectSelect({ value, items, onSelect }: SelectProps) {
  // A stored subject whose name was since blanked is not selectable, so it reads as unset.
  const selected = items.some((i) => i.subject.id === value) ? value : null;
  return (
    <select
      class="field w-full"
      value={selected ?? ''}
      onChange={(e) => onSelect(e.currentTarget.value === '' ? null : Number(e.currentTarget.value))}
    >
      <option value="">Selecione</option>
      {items.map(({ subject }) => (
        <option key={subject.id} value={subject.id}>
          {subject.name}
        </option>
      ))}
    </select>
  );
}

export function ResumeCursorBar({ cursor, items, onChange, onAdvance }: Props) {
  const allocated = items.find((i) => i.subject.id === cursor.stopped_subject_id)?.allocated ?? null;
  const { remaining, excess } = blockTime(allocated, cursor.elapsed_minutes);

  return (
    <section class="panel" aria-labelledby="resume-title">
      <PanelHeader id="resume-title" eyebrow="Retomada" title="Onde continuar">
        <button type="button" class="btn" disabled={items.length === 0} onClick={onAdvance}>
          <SkipForward size={14} aria-hidden="true" />
          Concluir bloco e avançar
        </button>
      </PanelHeader>
      <div class="grid grid-cols-2 items-end gap-3 px-5 py-4 lg:grid-cols-12">
        <Field label="Onde parei" class="col-span-2 md:col-span-1 lg:col-span-3">
          <SubjectSelect value={cursor.stopped_subject_id} items={items} onSelect={(id) => onChange({ stoppedSubjectId: id })} />
        </Field>
        <Field label="Próxima matéria" class="col-span-2 md:col-span-1 lg:col-span-3">
          <SubjectSelect value={cursor.next_subject_id} items={items} onSelect={(id) => onChange({ nextSubjectId: id })} />
        </Field>
        <Field label="Data" class="lg:col-span-2">
          <CommitInput
            class="field num w-full"
            inputMode="numeric"
            placeholder="DD/MM/AAAA"
            value={formatDate(cursor.updated_on)}
            onCommit={(raw) => {
              const updatedOn = commitDate(raw);
              if (updatedOn !== undefined) onChange({ updatedOn });
            }}
          />
        </Field>
        <Field label="Tempo decorrido (min)" class="lg:col-span-2">
          <CommitInput
            class="field num w-full text-right"
            inputMode="numeric"
            value={String(cursor.elapsed_minutes)}
            onCommit={(raw) => {
              const elapsedMinutes = commitCounter(raw);
              if (elapsedMinutes !== undefined) onChange({ elapsedMinutes });
            }}
          />
        </Field>
        <div class="col-span-2 lg:col-span-2 lg:text-right" role="group" aria-label="Tempo restante">
          <p class="mb-1 text-xs text-fg-2">Tempo restante</p>
          <p class="flex h-9 items-center gap-2 lg:justify-end">
            {excess > 0 && (
              <span class="num rounded-full border border-warn px-2 py-0.5 text-[11px] whitespace-nowrap text-warn">
                +{excess} min
              </span>
            )}
            <span class="num text-xl font-medium whitespace-nowrap">{remaining === null ? '—' : `${remaining} min`}</span>
          </p>
        </div>
      </div>
    </section>
  );
}
