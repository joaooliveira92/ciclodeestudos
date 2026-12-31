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
import { SelectMenu } from './SelectMenu';
import { SubjectSearch } from './SubjectSearch';
import { SlidingNumber } from './SlidingNumber';
import { common } from '../i18n/common';
import { messages } from '../i18n/locale';

const msg = messages(
  {
    nameOf: (name: string) => `Nome de ${name}`,
    namePlaceholder: 'Nome da disciplina',
    points: 'Pontos',
    pointsOf: (name: string) => `Pontos de ${name}`,
    weight: 'Peso',
    weightOf: (name: string) => `Peso de ${name}`,
    moduleOf: (name: string) => `Módulo de ${name}`,
    noModule: 'Sem módulo',
    unnamedModule: 'Módulo sem nome',
    removeName: (name: string) => `Remover ${name}`,
    removeQuestion: 'Remover disciplina?',
    removeWarning: (name: string) => `O avanço registrado em “${name}” será apagado.`,
    title: 'Disciplinas e módulos',
    subject: 'disciplina',
    subjects: 'disciplinas',
    pointsTotal: (points: string) => `, ${points} pontos`,
    module: (n: number) => `Módulo ${n}`,
    newModule: 'Novo módulo',
    moduleName: (title: string) => `Nome do módulo ${title}`,
    moduleNamePlaceholder: 'Nome do módulo',
    pointsUnit: 'pontos',
    removeModule: (title: string) => `Remover módulo ${title}`,
    removeModuleQuestion: 'Remover módulo?',
    removeModuleWarning: (title: string) => `As disciplinas de “${title}” continuam no ciclo, sem módulo.`,
    moduleColumn: 'Módulo',
    addIn: (title: string) => `Adicionar disciplina em ${title}`,
    searchPlaceholder: 'Adicionar disciplina: busque ou digite um nome',
    notRenamed: (name: string) => `Já existe uma disciplina chamada “${name}”. O nome não foi alterado.`,
    updated: (n: number) => `Ênfase atualizada em ${n} ${n === 1 ? 'disciplina' : 'disciplinas'}.`,
    help: 'Pontos e peso só mudam o ciclo quando você calcula a ênfase. A média vale 1,0, entre 0,5 e 2,0.',
    useCount: (n: number) => `Usar ${n} como quantidade de disciplinas`,
    calculateTip: 'Calcular ênfase pelos pontos e pesos',
    calculateQuestion: 'Calcular ênfase?',
    calculateWarning: (n: number) => (n === 1 ? 'A ênfase de 1 disciplina será substituída.' : `A ênfase de ${n} disciplinas será substituída.`),
    calculate: 'Calcular ênfase',
  },
  {
    nameOf: (name: string) => `Name of ${name}`,
    namePlaceholder: 'Subject name',
    points: 'Points',
    pointsOf: (name: string) => `Points of ${name}`,
    weight: 'Weight',
    weightOf: (name: string) => `Weight of ${name}`,
    moduleOf: (name: string) => `Module of ${name}`,
    noModule: 'No module',
    unnamedModule: 'Unnamed module',
    removeName: (name: string) => `Remove ${name}`,
    removeQuestion: 'Remove subject?',
    removeWarning: (name: string) => `The progress recorded in “${name}” will be erased.`,
    title: 'Subjects and modules',
    subject: 'subject',
    subjects: 'subjects',
    pointsTotal: (points: string) => `, ${points} points`,
    module: (n: number) => `Module ${n}`,
    newModule: 'New module',
    moduleName: (title: string) => `Name of module ${title}`,
    moduleNamePlaceholder: 'Module name',
    pointsUnit: 'points',
    removeModule: (title: string) => `Remove module ${title}`,
    removeModuleQuestion: 'Remove module?',
    removeModuleWarning: (title: string) => `The subjects of “${title}” stay in the cycle, without a module.`,
    moduleColumn: 'Module',
    addIn: (title: string) => `Add subject to ${title}`,
    searchPlaceholder: 'Add subject: search or type a name',
    notRenamed: (name: string) => `There is already a subject called “${name}”. The name was not changed.`,
    updated: (n: number) => `Emphasis updated for ${n} ${n === 1 ? 'subject' : 'subjects'}.`,
    help: 'Points and weight only change the cycle when you calculate the emphasis. The average is 1.0, between 0.5 and 2.0.',
    useCount: (n: number) => `Use ${n} as the number of subjects`,
    calculateTip: 'Calculate emphasis from points and weights',
    calculateQuestion: 'Calculate emphasis?',
    calculateWarning: (n: number) => (n === 1 ? 'The emphasis of 1 subject will be replaced.' : `The emphasis of ${n} subjects will be replaced.`),
    calculate: 'Calculate emphasis',
  },
);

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
  const name = subject.name.trim() || common.noNameLower;
  return (
    <li class={`${ROW} border-b border-line pb-3 last:border-b-0 last:pb-0 sm:border-b-0 sm:pb-0`} data-subject={name}>
      <CommitInput
        class="field col-span-3 min-w-0 sm:col-span-1"
        aria-label={msg.nameOf(name)}
        placeholder={msg.namePlaceholder}
        value={subject.name}
        onCommit={(next) => onRename(subject.id, next)}
      />
      <span>
        <Caption>{msg.points}</Caption>
        <CommitInput
          class="field num w-full min-w-0 text-right"
          inputMode="decimal"
          placeholder="—"
          aria-label={msg.pointsOf(name)}
          value={subject.points === null ? '' : formatForInput(subject.points)}
          onCommit={(raw) => {
            const points = commitPoints(raw);
            if (points !== undefined) onUpdate(subject.id, { points });
          }}
        />
      </span>
      <span>
        <Caption>{msg.weight}</Caption>
        <CommitInput
          class="field num w-full min-w-0 text-right"
          inputMode="decimal"
          placeholder="—"
          aria-label={msg.weightOf(name)}
          value={subject.weight === null ? '' : formatForInput(subject.weight)}
          onCommit={(raw) => {
            const weight = commitWeight(raw);
            if (weight !== undefined) onUpdate(subject.id, { weight });
          }}
        />
      </span>
      <SelectMenu
        class="field col-span-2 w-full min-w-0 sm:col-span-1"
        aria-label={msg.moduleOf(name)}
        value={String(subject.module_id ?? '')}
        options={[{ value: '', label: msg.noModule }, ...modules.map((m) => ({ value: String(m.id), label: m.name || msg.unnamedModule }))]}
        onChange={(value) => onUpdate(subject.id, { module_id: value === '' ? null : Number(value) })}
      />
      <button
        type="button"
        class="btn w-8 justify-self-end px-0!"
        aria-label={msg.removeName(name)}
        title={msg.removeName(name)}
        onClick={async () => {
          const yes =
            !withProgress.has(subject.id) ||
            (await confirm({
              title: msg.removeQuestion,
              description: msg.removeWarning(name),
              confirmLabel: common.remove,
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
            {msg.title}
          </h2>
          <p class="num mt-0.5 text-xs text-fg-2">
            <SlidingNumber value={named} /> {named === 1 ? msg.subject : msg.subjects}
            {points > 0 && <SlidingNumber value={msg.pointsTotal(formatDecimal(points))} />}
          </p>
        </div>
        <div class="flex items-center gap-2">
          <button type="button" class="btn" onClick={() => props.onAddModule(msg.module(modules.length + 1))}>
            <Plus size={14} aria-hidden="true" />
            {msg.newModule}
          </button>
          <button type="button" class="btn w-8 px-0!" onClick={onClose} aria-label={common.close} title={common.close}>
            <X size={14} aria-hidden="true" />
          </button>
        </div>
      </header>

      <div class="min-h-0 flex-1 space-y-4 overflow-y-auto p-4 sm:p-6" data-scroll>
        {groups.map((module) => {
          const id = module?.id ?? null;
          const members = subjects.filter((s) => s.module_id === id);
          const title = module ? module.name || msg.unnamedModule : msg.noModule;
          const subtotal = totalPoints(members);
          return (
            <section key={id ?? 'none'} class="rounded-lg border border-line" aria-label={title}>
              <header class="flex items-center gap-3 border-b border-line px-3 py-2">
                {module ? (
                  <CommitInput
                    class="field min-w-0 flex-1 border-transparent! bg-transparent! font-semibold"
                    aria-label={msg.moduleName(title)}
                    placeholder={msg.moduleNamePlaceholder}
                    value={module.name}
                    onCommit={(name) => props.onRenameModule(module.id, name)}
                  />
                ) : (
                  <h3 class="flex-1 px-3 py-2 font-semibold">{title}</h3>
                )}
                {subtotal > 0 && <span class="num text-xs whitespace-nowrap text-fg-2"><SlidingNumber value={formatDecimal(subtotal)} /> {msg.pointsUnit}</span>}
                {module && (
                  <button
                    type="button"
                    class="btn w-8 px-0!"
                    aria-label={msg.removeModule(title)}
                    title={msg.removeModule(title)}
                    onClick={async () => {
                      const yes =
                        members.length === 0 ||
                        (await confirm({
                          title: msg.removeModuleQuestion,
                          description: msg.removeModuleWarning(title),
                          confirmLabel: common.remove,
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
                      <span>{common.subject}</span>
                      <span class="text-right">{msg.points}</span>
                      <span class="text-right">{msg.weight}</span>
                      <span>{msg.moduleColumn}</span>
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
                  label={msg.addIn(title)}
                  placeholder={msg.searchPlaceholder}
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
            ? msg.notRenamed(refused.trim())
            : applied !== null
            ? msg.updated(applied)
            : msg.help}
          {refused === null && applied !== null && target !== null && named !== target && (
            <button type="button" class="ml-2 text-fg underline" onClick={() => props.onTargetChange(named)}>
              {msg.useCount(named)}
            </button>
          )}
        </p>
        <button
          type="button"
          class="btn"
          title={msg.calculateTip}
          aria-label={msg.calculateTip}
          onClick={async () => {
            const count = suggestions.length;
            const yes =
              count === 0 ||
              (await confirm({
                title: msg.calculateQuestion,
                description: msg.calculateWarning(count),
                confirmLabel: common.replace,
                tone: 'default',
              }));
            if (!yes) return;
            if (count) props.onSetEmphases(suggestions);
            setApplied(count);
            setRefused(null);
          }}
        >
          <Calculator size={14} aria-hidden="true" />
          {msg.calculate}
        </button>
      </footer>
    </>
  );
}
