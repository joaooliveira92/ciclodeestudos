import { Calculator, Plus, Trash2, X } from 'lucide-preact';
import { useState } from 'preact/hooks';
import type { EmphasisChange, StudyModule, Subject, SubjectPatch } from '../db/types';
import { isActive } from '../domain/calc';
import { isNameTaken } from '../domain/catalog';
import { formatDecimal, formatForInput } from '../domain/format';
import { commitPoints, commitWeight } from '../domain/parse';
import { suggestEmphases, totalPoints } from '../domain/relevance';
import { confirm } from '../state/confirm';
import { CommitInput } from './CommitInput';
import { SubjectSearch } from './SubjectSearch';
import { SlidingNumber } from './SlidingNumber';

export interface ManagerActions {
  onAdd: (name: string, moduleId: number | null) => void;
  onUpdate: (id: number, patch: SubjectPatch) => void;
  onDelete: (id: number) => void;
  onAddModule: (name: string) => void;
  onRenameModule: (id: number, name: string) => void;
  onDeleteModule: (id: number) => void;
  onSetEmphases: (changes: EmphasisChange[]) => void;
  onTargetChange: (target: number | null) => void;
}

interface Props extends ManagerActions {
  titleId: string;
  subjects: Subject[];
  modules: StudyModule[];
  target: number | null;
  /** Subjects with recorded progress, which deleting would erase. */
  withProgress: Set<number>;
  onClose: () => void;
}

const ROW = 'grid grid-cols-[1fr_1fr_auto] items-center gap-2 sm:grid-cols-[minmax(0,1fr)_4.5rem_4.5rem_15rem_auto]';

const Caption = ({ children }: { children: string }) => <span class="mb-1 block text-[11px] text-fg-3 sm:hidden">{children}</span>;

type RowProps = Pick<Props, 'modules' | 'withProgress' | 'onUpdate' | 'onDelete'> & {
  subject: Subject;
  /** Saves the name, unless another subject has it. */
  onRename: (id: number, name: string) => void;
};

function Row({ subject, modules, withProgress, onUpdate, onRename, onDelete }: RowProps) {
  const name = subject.name.trim() || 'sem nome';
  return (
    <li class={`${ROW} border-b border-line pb-3 last:border-b-0 last:pb-0 sm:border-b-0 sm:pb-0`} data-subject={name}>
      <CommitInput
        class="field col-span-3 min-w-0 sm:col-span-1"
        aria-label={`Nome de ${name}`}
        placeholder="Nome da disciplina"
        value={subject.name}
        onCommit={(next) => onRename(subject.id, next)}
      />
      <span>
        <Caption>Pontos</Caption>
        <CommitInput
          class="field num w-full min-w-0 text-right"
          inputMode="decimal"
          placeholder="—"
          aria-label={`Pontos de ${name}`}
          value={subject.points === null ? '' : formatForInput(subject.points)}
          onCommit={(raw) => {
            const points = commitPoints(raw);
            if (points !== undefined) onUpdate(subject.id, { points });
          }}
        />
      </span>
      <span>
        <Caption>Peso</Caption>
        <CommitInput
          class="field num w-full min-w-0 text-right"
          inputMode="decimal"
          placeholder="—"
          aria-label={`Peso de ${name}`}
          value={subject.weight === null ? '' : formatForInput(subject.weight)}
          onCommit={(raw) => {
            const weight = commitWeight(raw);
            if (weight !== undefined) onUpdate(subject.id, { weight });
          }}
        />
      </span>
      <select
        class="field col-span-2 w-full min-w-0 sm:col-span-1"
        aria-label={`Módulo de ${name}`}
        value={subject.module_id ?? ''}
        onChange={(e) => onUpdate(subject.id, { module_id: e.currentTarget.value === '' ? null : Number(e.currentTarget.value) })}
      >
        <option value="">Sem módulo</option>
        {modules.map((m) => (
          <option key={m.id} value={m.id}>
            {m.name || 'Módulo sem nome'}
          </option>
        ))}
      </select>
      <button
        type="button"
        class="btn w-8 justify-self-end px-0!"
        aria-label={`Remover ${name}`}
        title={`Remover ${name}`}
        onClick={async () => {
          const yes =
            !withProgress.has(subject.id) ||
            (await confirm({
              title: 'Remover disciplina?',
              description: `O avanço registrado em “${name}” será apagado.`,
              confirmLabel: 'Remover',
            }));
          if (yes) onDelete(subject.id);
        }}
      >
        <Trash2 size={14} aria-hidden="true" />
      </button>
    </li>
  );
}

export function SubjectManager(props: Props) {
  const { titleId, subjects, modules, target, onClose } = props;
  const [applied, setApplied] = useState<number | null>(null);
  const [refused, setRefused] = useState<string | null>(null);
  const rename = (id: number, name: string) => {
    const isTaken = isNameTaken(subjects, name, id);
    setRefused(isTaken ? name : null);
    if (!isTaken) props.onUpdate(id, { name });
  };
  const taken = subjects.map((s) => s.name);
  const named = subjects.filter(isActive).length;
  const points = totalPoints(subjects);
  const suggestions = suggestEmphases(subjects);

  const groups: (StudyModule | null)[] = [...modules];
  if (modules.length === 0 || subjects.some((s) => s.module_id === null)) groups.push(null);

  return (
    <>
      <header class="flex items-start justify-between gap-3 border-b border-line px-4 py-4 sm:px-6">
        <div>
          <h2 id={titleId} class="text-lg font-semibold">
            Disciplinas e módulos
          </h2>
          <p class="num mt-0.5 text-xs text-fg-2">
            <SlidingNumber value={named} /> {named === 1 ? 'disciplina' : 'disciplinas'}
            {points > 0 && <SlidingNumber value={`, ${formatDecimal(points)} pontos`} />}
          </p>
        </div>
        <div class="flex items-center gap-2">
          <button type="button" class="btn" onClick={() => props.onAddModule(`Módulo ${modules.length + 1}`)}>
            <Plus size={14} aria-hidden="true" />
            Novo módulo
          </button>
          <button type="button" class="btn w-8 px-0!" onClick={onClose} aria-label="Fechar" title="Fechar">
            <X size={14} aria-hidden="true" />
          </button>
        </div>
      </header>

      <div class="min-h-0 flex-1 space-y-4 overflow-y-auto p-4 sm:p-6" data-scroll>
        {groups.map((module) => {
          const id = module?.id ?? null;
          const members = subjects.filter((s) => s.module_id === id);
          const title = module ? module.name || 'Módulo sem nome' : 'Sem módulo';
          const subtotal = totalPoints(members);
          return (
            <section key={id ?? 'none'} class="rounded-lg border border-line" aria-label={title}>
              <header class="flex items-center gap-3 border-b border-line px-3 py-2">
                {module ? (
                  <CommitInput
                    class="field min-w-0 flex-1 border-transparent! bg-transparent! font-semibold"
                    aria-label={`Nome do módulo ${title}`}
                    placeholder="Nome do módulo"
                    value={module.name}
                    onCommit={(name) => props.onRenameModule(module.id, name)}
                  />
                ) : (
                  <h3 class="flex-1 px-3 py-2 font-semibold">{title}</h3>
                )}
                {subtotal > 0 && <span class="num text-xs whitespace-nowrap text-fg-2"><SlidingNumber value={formatDecimal(subtotal)} /> pontos</span>}
                {module && (
                  <button
                    type="button"
                    class="btn w-8 px-0!"
                    aria-label={`Remover módulo ${title}`}
                    title={`Remover módulo ${title}`}
                    onClick={async () => {
                      const yes =
                        members.length === 0 ||
                        (await confirm({
                          title: 'Remover módulo?',
                          description: `As disciplinas de “${title}” continuam no ciclo, sem módulo.`,
                          confirmLabel: 'Remover',
                        }));
                      if (yes) props.onDeleteModule(module.id);
                    }}
                  >
                    <Trash2 size={14} aria-hidden="true" />
                  </button>
                )}
              </header>
              <div class="space-y-3 p-3">
                {members.length > 0 && (
                  <>
                    <div class={`hidden! text-[11px] text-fg-3 sm:grid! ${ROW}`} aria-hidden="true">
                      <span>Disciplina</span>
                      <span class="text-right">Pontos</span>
                      <span class="text-right">Peso</span>
                      <span>Módulo</span>
                      <span class="w-8" />
                    </div>
                    <ul class="space-y-3 sm:space-y-2">
                      {members.map((s) => (
                        <Row key={s.id} subject={s} {...props} onRename={rename} />
                      ))}
                    </ul>
                  </>
                )}
                <SubjectSearch
                  taken={taken}
                  label={`Adicionar disciplina em ${title}`}
                  placeholder="Adicionar disciplina: busque ou digite um nome"
                  onPick={(name) => props.onAdd(name, id)}
                />
              </div>
            </section>
          );
        })}
      </div>

      <footer class="flex flex-wrap items-center justify-between gap-3 border-t border-line px-4 py-3 sm:px-6">
        <p class={`max-w-md text-xs ${refused !== null ? 'text-danger' : 'text-fg-2'}`} role="status">
          {refused !== null
            ? `Já existe uma disciplina chamada “${refused.trim()}”. O nome não foi alterado.`
            : applied !== null
            ? `Ênfase atualizada em ${applied} ${applied === 1 ? 'disciplina' : 'disciplinas'}.`
            : 'Pontos e peso só mudam o ciclo quando você calcula a ênfase. A média vale 1,0, entre 0,5 e 2,0.'}
          {refused === null && applied !== null && target !== null && named !== target && (
            <button type="button" class="ml-2 text-fg underline" onClick={() => props.onTargetChange(named)}>
              Usar {named} como quantidade de matérias
            </button>
          )}
        </p>
        <button
          type="button"
          class="btn"
          title="Calcular ênfase pelos pontos e pesos"
          aria-label="Calcular ênfase pelos pontos e pesos"
          onClick={async () => {
            const count = suggestions.length;
            const yes =
              count === 0 ||
              (await confirm({
                title: 'Calcular ênfase?',
                description: count === 1 ? 'A ênfase de 1 disciplina será substituída.' : `A ênfase de ${count} disciplinas será substituída.`,
                confirmLabel: 'Substituir',
                tone: 'default',
              }));
            if (!yes) return;
            if (count) props.onSetEmphases(suggestions);
            setApplied(count);
            setRefused(null);
          }}
        >
          <Calculator size={14} aria-hidden="true" />
          Calcular ênfase
        </button>
      </footer>
    </>
  );
}
