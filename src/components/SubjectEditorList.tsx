import { BookOpen, Settings2 } from 'lucide-preact';
import { useRef, useState } from 'preact/hooks';
import type { StudyModule, Subject } from '../db/types';
import { commitEmphasis } from '../domain/parse';
import { useKeyCommands } from '../keys/row';
import { lazy, loadFailed } from '../lazy';
import { CycleTree } from './CycleTree';
import { EmptyState } from './EmptyState';
import { ExpandingDialog } from './ExpandingDialog';
import { PanelHeader } from './PanelHeader';
import type { ManagerActions } from './SubjectManager';
import { messages } from '../i18n/locale';
import en from '../locales/en-US/components/SubjectEditorList';
import pt from '../locales/pt-BR/components/SubjectEditorList';

const msg = messages(en, pt);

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
      <PanelHeader id="subjects-title" eyebrow={msg.step} title={msg.title}>
        <button ref={trigger} type="button" class="btn-primary gap-1.5" data-cmd="subjects" onClick={open} onPointerEnter={SubjectManager.warm} onFocus={SubjectManager.warm} aria-haspopup="dialog">
          <Settings2 size={14} aria-hidden="true" />
          {msg.manage}
        </button>
      </PanelHeader>
      {subjects.length === 0 ? (
        <EmptyState icon={BookOpen} title={msg.emptyTitle}>
          {msg.emptyText}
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
