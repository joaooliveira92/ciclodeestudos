import { SubjectMark } from './SubjectMark';
import { BookOpen } from 'lucide-preact';
import { EmptyState } from './EmptyState';
import { GripVertical, Settings2 } from 'lucide-preact';
import { useRef, useState } from 'preact/hooks';
import type { StudyModule, Subject } from '../db/types';
import { formatDecimal, formatEmphasis } from '../domain/format';
import { lazy, loadFailed } from '../lazy';
import { commitEmphasis, EMPHASIS_MAX, EMPHASIS_MIN } from '../domain/parse';
import { useKeyCommands } from '../keys/row';
import { CommitInput } from './CommitInput';
import { ExpandingDialog } from './ExpandingDialog';
import { PanelHeader } from './PanelHeader';
import { Sortable, SortableItem, SortableItemHandle } from './reui/sortable';
import type { ManagerActions } from './SubjectManager';

const SubjectManager = lazy(() => import('./SubjectManager').then((m) => m.SubjectManager));

interface Props extends ManagerActions {
  subjects: Subject[];
  modules: StudyModule[];
  target: number | null;
  withProgress: Set<number>;
  onMove: (id: number, to: number) => void;
}

type ItemProps = Pick<Props, 'onUpdate'> & {
  /** Sortable finds the dragged row by this prop, to draw the copy that follows the pointer. */
  value: string;
  subject: Subject;
  module?: StudyModule;
  index: number;
};

const nameOf = (subject: Subject, index: number) => subject.name.trim() || `matéria ${index + 1}`;

/** What a screen reader hears while reordering. */
function accessibility(subjects: Subject[]) {
  const find = (id: string | number) => subjects.findIndex((s) => String(s.id) === id);
  const name = (id: string | number) => nameOf(subjects[find(id)], find(id));
  const place = (id: string | number) => `posição ${find(id) + 1} de ${subjects.length}`;
  return {
    screenReaderInstructions: {
      draggable: 'Para reordenar, aperte espaço, mova com as setas e aperte espaço para soltar. Esc cancela.',
    },
    announcements: {
      onDragStart: ({ active }: { active: { id: string | number } }) => `${name(active.id)} selecionada, ${place(active.id)}.`,
      onDragOver: ({ active, over }: DragIds) => (over ? `${name(active.id)} na ${place(over.id)}.` : undefined),
      onDragEnd: ({ active, over }: DragIds) => (over ? `${name(active.id)} solta na ${place(over.id)}.` : undefined),
      onDragCancel: ({ active }: { active: { id: string | number } }) => `Reordenação de ${name(active.id)} cancelada.`,
    },
  };
}

type DragIds = { active: { id: string | number }; over: { id: string | number } | null };

function SubjectItem({ value, subject, module, index, onUpdate }: ItemProps) {
  const [dragged, setDragged] = useState<number | null>(null);
  const emphasis = dragged ?? subject.emphasis;
  const label = nameOf(subject, index);

  return (
    // Only the handle starts a drag and takes focus: the row holds its own controls.
    <SortableItem
      value={value}
      render={<li />}
      role="listitem"
      data-row="subject"
      data-id={subject.id}
      tabIndex={-1}
      aria-roledescription={undefined}
      aria-describedby={undefined}
      aria-pressed={undefined}
      aria-disabled={undefined}
      className="relative list-none space-y-3 bg-panel px-5 py-4"
    >
      <div class="flex flex-wrap items-center gap-2">
        <SortableItemHandle
          render={<button type="button" />}
          className="btn w-8 touch-none px-0"
          aria-label={`Reordenar ${label}`}
        >
          <GripVertical size={14} aria-hidden="true" />
        </SortableItemHandle>
        <span class="num w-6 text-xs text-fg-3">{index + 1}</span>
        <div class="min-w-0 flex-1 basis-40">
          <p class={`font-medium break-words ${subject.name.trim() ? '' : 'text-fg-3'}`} data-subject-name>
            <SubjectMark id={subject.id} class="mr-2" />
            {subject.name.trim() || 'Sem nome'}
          </p>
          {(module || subject.points !== null) && (
            <p class="truncate text-[11px] text-fg-3">
              {[module?.name, subject.points !== null && `${formatDecimal(subject.points)} pontos`].filter(Boolean).join(', ')}
            </p>
          )}
        </div>
      </div>
      <div class="flex items-center gap-3 sm:pl-18">
        <span class="text-[11px] font-medium tracking-wider text-fg-3">ÊNFASE</span>
        <input
          type="range"
          class="range flex-1"
          min={EMPHASIS_MIN}
          max={EMPHASIS_MAX}
          step="0.1"
          aria-label={`Ênfase de ${label}`}
          value={emphasis}
          onInput={(e) => setDragged(Number(e.currentTarget.value))}
          onChange={(e) => {
            setDragged(null);
            onUpdate(subject.id, { emphasis: Number(e.currentTarget.value) });
          }}
        />
        <CommitInput
          class="field num w-16 text-right"
          inputMode="decimal"
          aria-label={`Valor da ênfase de ${label}`}
          value={formatEmphasis(emphasis)}
          onCommit={(raw) => {
            const value = commitEmphasis(raw);
            if (value !== undefined) onUpdate(subject.id, { emphasis: value });
          }}
        />
      </div>
    </SortableItem>
  );
}

export function SubjectEditorList({ subjects, modules, target, withProgress, onMove, ...actions }: Props) {
  const [mode, setMode] = useState<'closed' | 'open' | 'closing'>('closed');
  const panel = useRef<HTMLElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);

  // Loaded before the dialog mounts, which measures its content to animate.
  const open = () => SubjectManager.need().then(() => setMode('open'), loadFailed);

  const close = () => {
    // Commits a field being typed in before the dialog goes away.
    (document.activeElement as HTMLElement | null)?.blur();
    setMode('closing');
  };

  useKeyCommands((command, id, kind) => {
    const index = subjects.findIndex((s) => s.id === id);
    if (kind !== 'subject' || index < 0) return;
    if (command === 'row-move-up' && index > 0) onMove(id, index - 1);
    if (command === 'row-move-down' && index < subjects.length - 1) onMove(id, index + 1);
    if (command === 'row-more' || command === 'row-less') {
      const value = commitEmphasis(String(Math.round((subjects[index].emphasis + (command === 'row-more' ? 0.1 : -0.1)) * 10) / 10));
      if (value !== undefined) actions.onUpdate(id, { emphasis: value });
    }
  });

  return (
    <section ref={panel} class="panel" aria-labelledby="subjects-title">
      <PanelHeader id="subjects-title" eyebrow="Etapas 4 e 5" title="Matérias e ênfase">
        <button ref={trigger} type="button" class="btn-primary gap-1.5" data-cmd="subjects" onClick={open} onPointerEnter={SubjectManager.warm} onFocus={SubjectManager.warm} aria-haspopup="dialog">
          <Settings2 size={14} aria-hidden="true" />
          Gerenciar disciplinas
        </button>
      </PanelHeader>
      <p class="num border-b border-line px-5 py-2 text-[11px] text-fg-3">
        ÊNFASE: {formatEmphasis(EMPHASIS_MIN)} a {formatEmphasis(EMPHASIS_MAX)}
      </p>
      {subjects.length === 0 ? (
        <EmptyState icon={BookOpen} title="Nenhuma matéria ainda">
          Use “Gerenciar disciplinas” para montar o ciclo.
        </EmptyState>
      ) : (
        <Sortable
          value={subjects}
          getItemValue={(subject) => String(subject.id)}
          onValueChange={() => {}}
          onMove={({ activeIndex, overIndex }) => onMove(subjects[activeIndex].id, overIndex)}
          accessibility={accessibility(subjects)}
          render={<ul />}
          className="divide-y divide-line"
        >
          {subjects.map((subject, index) => (
            <SubjectItem
              key={subject.id}
              value={String(subject.id)}
              subject={subject}
              module={modules.find((m) => m.id === subject.module_id)}
              index={index}
              onUpdate={actions.onUpdate}
            />
          ))}
        </Sortable>
      )}

      {mode !== 'closed' && (
        <ExpandingDialog
          origin={panel}
          labelledBy="manager-title"
          closing={mode === 'closing'}
          onRequestClose={close}
          onClosed={() => {
            setMode('closed');
            trigger.current?.focus({ preventScroll: true });
          }}
        >
          <SubjectManager
            titleId="manager-title"
            subjects={subjects}
            modules={modules}
            target={target}
            withProgress={withProgress}
            onClose={close}
            {...actions}
          />
        </ExpandingDialog>
      )}
    </section>
  );
}
