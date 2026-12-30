import { ArrowDown, ArrowUp, Settings2 } from 'lucide-preact';
import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { MoveDirection, StudyModule, Subject } from '../db/types';
import { formatDecimal, formatEmphasis } from '../domain/format';
import { lazy, LOAD_ERROR } from '../lazy';
import { commitEmphasis, EMPHASIS_MAX, EMPHASIS_MIN } from '../domain/parse';
import { CommitInput } from './CommitInput';
import { ExpandingDialog } from './ExpandingDialog';
import { PanelHeader } from './PanelHeader';
import type { ManagerActions } from './SubjectManager';

const SubjectManager = lazy(() => import('./SubjectManager').then((m) => m.SubjectManager));

interface Props extends ManagerActions {
  subjects: Subject[];
  modules: StudyModule[];
  target: number | null;
  withProgress: Set<number>;
  onMove: (id: number, direction: MoveDirection) => void;
}

type ItemProps = Pick<Props, 'onUpdate' | 'onMove'> & {
  subject: Subject;
  module?: StudyModule;
  index: number;
  count: number;
};

function SubjectItem({ subject, module, index, count, onUpdate, onMove }: ItemProps) {
  const [dragged, setDragged] = useState<number | null>(null);
  const emphasis = dragged ?? subject.emphasis;
  const moved = useRef<MoveDirection | null>(null);
  const up = useRef<HTMLButtonElement>(null);
  const down = useRef<HTMLButtonElement>(null);
  const label = subject.name.trim() || `matéria ${index + 1}`;

  // Reordering moves the DOM node and drops focus; give it back to the keyboard user.
  useLayoutEffect(() => {
    if (moved.current === null) return;
    const [same, other] = moved.current === -1 ? [up, down] : [down, up];
    (same.current?.disabled ? other : same).current?.focus();
    moved.current = null;
  }, [index]);

  const move = (direction: MoveDirection) => {
    moved.current = direction;
    onMove(subject.id, direction);
  };

  return (
    <li class="space-y-3 px-5 py-4">
      <div class="flex flex-wrap items-center gap-2">
        <span class="num w-6 text-xs text-fg-3">{index + 1}</span>
        <div class="min-w-0 flex-1 basis-40">
          <p class={`font-medium break-words ${subject.name.trim() ? '' : 'text-fg-3'}`} data-subject-name>
            {subject.name.trim() || 'Sem nome'}
          </p>
          {(module || subject.points !== null) && (
            <p class="truncate text-[11px] text-fg-3">
              {[module?.name, subject.points !== null && `${formatDecimal(subject.points)} pontos`].filter(Boolean).join(', ')}
            </p>
          )}
        </div>
        <div class="ml-auto flex gap-1">
          <button ref={up} type="button" class="btn max-sm:w-8 max-sm:px-0" disabled={index === 0} onClick={() => move(-1)} aria-label={`Subir ${label}`}>
            <ArrowUp size={14} aria-hidden="true" /> <span class="max-sm:hidden">Subir</span>
          </button>
          <button
            ref={down}
            type="button"
            class="btn max-sm:w-8 max-sm:px-0"
            disabled={index === count - 1}
            onClick={() => move(1)}
            aria-label={`Descer ${label}`}
          >
            <ArrowDown size={14} aria-hidden="true" /> <span class="max-sm:hidden">Descer</span>
          </button>
        </div>
      </div>
      <div class="flex items-center gap-3 sm:pl-8">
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
    </li>
  );
}

export function SubjectEditorList({ subjects, modules, target, withProgress, onMove, ...actions }: Props) {
  const [mode, setMode] = useState<'closed' | 'open' | 'closing'>('closed');
  const panel = useRef<HTMLElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);

  // Loaded before the dialog mounts, which measures its content to animate.
  const open = () => SubjectManager.preload().then(() => setMode('open'), () => alert(LOAD_ERROR));

  const close = () => {
    // Commits a field being typed in before the dialog goes away.
    (document.activeElement as HTMLElement | null)?.blur();
    setMode('closing');
  };

  return (
    <section ref={panel} class="panel" aria-labelledby="subjects-title">
      <PanelHeader id="subjects-title" eyebrow="Etapas 4 e 5" title="Matérias e ênfase">
        <button ref={trigger} type="button" class="btn-primary gap-1.5" onClick={open} onPointerEnter={SubjectManager.warm} onFocus={SubjectManager.warm} aria-haspopup="dialog">
          <Settings2 size={14} aria-hidden="true" />
          Gerenciar disciplinas
        </button>
      </PanelHeader>
      <p class="num border-b border-line px-5 py-2 text-[11px] text-fg-3">
        ÊNFASE: {formatEmphasis(EMPHASIS_MIN)} a {formatEmphasis(EMPHASIS_MAX)}
      </p>
      {subjects.length === 0 ? (
        <p class="px-5 py-10 text-center text-fg-3">Nenhuma matéria ainda. Use “Gerenciar disciplinas” para montar o ciclo.</p>
      ) : (
        <ul class="divide-y divide-line">
          {subjects.map((subject, index) => (
            <SubjectItem
              key={subject.id}
              subject={subject}
              module={modules.find((m) => m.id === subject.module_id)}
              index={index}
              count={subjects.length}
              onMove={onMove}
              onUpdate={actions.onUpdate}
            />
          ))}
        </ul>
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
