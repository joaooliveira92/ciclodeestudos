import { BookOpen, Settings2 } from 'lucide-preact';
import { useRef, useState } from 'preact/hooks';
import type { StudyModule, Subject } from '../db/types';
import { lazy, loadFailed } from '../lazy';
import { CycleTree } from './CycleTree';
import { EmptyState } from './EmptyState';
import { ExpandingDialog } from './ExpandingDialog';
import { PanelHeader } from './PanelHeader';
import type { ManagerActions } from './SubjectManager';

const SubjectManager = lazy(() => import('./SubjectManager').then((m) => m.SubjectManager));

interface Props extends ManagerActions {
  subjects: Subject[];
  modules: StudyModule[];
  target: number | null;
  withProgress: Set<number>;
  onMove: (id: number, to: number) => void;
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

  return (
    <section ref={panel} class="panel" aria-labelledby="subjects-title">
      <PanelHeader id="subjects-title" eyebrow="Etapas 4 e 5" title="Matérias e ênfase">
        <button ref={trigger} type="button" class="btn-primary gap-1.5" onClick={open} onPointerEnter={SubjectManager.warm} onFocus={SubjectManager.warm} aria-haspopup="dialog">
          <Settings2 size={14} aria-hidden="true" />
          Gerenciar disciplinas
        </button>
      </PanelHeader>
      {subjects.length === 0 ? (
        <EmptyState icon={BookOpen} title="Nenhuma matéria ainda">
          Use “Gerenciar disciplinas” para montar o ciclo.
        </EmptyState>
      ) : (
        <CycleTree
          subjects={subjects}
          modules={modules}
          withProgress={withProgress}
          onUpdate={actions.onUpdate}
          onMove={onMove}
          onDelete={actions.onDelete}
          onManage={open}
        />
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
