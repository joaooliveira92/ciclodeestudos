import { ArrowDown, ArrowUp, Plus, X } from 'lucide-preact';
import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { MoveDirection, Subject, SubjectPatch } from '../db/types';
import { formatEmphasis } from '../domain/format';
import { commitEmphasis, EMPHASIS_MAX, EMPHASIS_MIN } from '../domain/parse';
import { CommitInput } from './CommitInput';
import { PanelHeader } from './PanelHeader';
import { SubjectSearch } from './SubjectSearch';

interface Props {
  subjects: Subject[];
  onAdd: (name?: string) => void;
  onUpdate: (id: number, patch: SubjectPatch) => void;
  onMove: (id: number, direction: MoveDirection) => void;
  onDelete: (id: number) => void;
}

type ItemProps = Pick<Props, 'onUpdate' | 'onMove' | 'onDelete'> & {
  subject: Subject;
  index: number;
  count: number;
};

function SubjectItem({ subject, index, count, onUpdate, onMove, onDelete }: ItemProps) {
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
        <CommitInput
          class="field min-w-0 flex-1 basis-40"
          aria-label={`Matéria ${index + 1}`}
          placeholder="Matéria"
          value={subject.name}
          onCommit={(name) => onUpdate(subject.id, { name })}
        />
        <div class="ml-auto flex gap-1">
          <button ref={up} type="button" class="btn" disabled={index === 0} onClick={() => move(-1)} aria-label={`Subir ${label}`}>
            <ArrowUp size={14} aria-hidden="true" /> Subir
          </button>
          <button
            ref={down}
            type="button"
            class="btn"
            disabled={index === count - 1}
            onClick={() => move(1)}
            aria-label={`Descer ${label}`}
          >
            <ArrowDown size={14} aria-hidden="true" /> Descer
          </button>
          <button type="button" class="btn w-8 px-0!" onClick={() => onDelete(subject.id)} aria-label={`Excluir ${label}`} title="Excluir">
            <X size={14} aria-hidden="true" />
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

export function SubjectEditorList({ subjects, onAdd, ...handlers }: Props) {
  return (
    <section class="panel" aria-labelledby="subjects-title">
      <PanelHeader id="subjects-title" eyebrow="Etapas 4 e 5" title="Matérias e ênfase">
        <button type="button" class="btn-primary gap-1.5" onClick={() => onAdd()}>
          <Plus size={14} aria-hidden="true" />
          Adicionar matéria
        </button>
      </PanelHeader>
      <SubjectSearch taken={subjects.map((s) => s.name)} onPick={onAdd} />
      <p class="num border-b border-line px-5 py-2 text-[11px] text-fg-3">
        ÊNFASE: {formatEmphasis(EMPHASIS_MIN)} a {formatEmphasis(EMPHASIS_MAX)}
      </p>
      {subjects.length === 0 ? (
        <p class="px-5 py-10 text-center text-fg-3">Nenhuma matéria ainda. Adicione a primeira para montar o ciclo.</p>
      ) : (
        <ul class="divide-y divide-line">
          {subjects.map((subject, index) => (
            <SubjectItem key={subject.id} subject={subject} index={index} count={subjects.length} {...handlers} />
          ))}
        </ul>
      )}
    </section>
  );
}
