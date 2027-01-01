import { Settings2 } from 'lucide-preact';
import { useRef, useState } from 'preact/hooks';
import type { StudyModule, StudyPhase, Subject, SubjectProgress } from '../db/types';
import type { CycleItem } from '../domain/calc';
import type { Offer } from '../domain/offer';
import type { Split } from '../domain/split';
import { lazy, loadFailed } from '../lazy';
import { ExpandingDialog } from './ExpandingDialog';
import type { ManagerActions } from './SubjectManager';
import { messages } from '../i18n/locale';
import en from '../locales/en-US/components/SubjectManagerButton';
import pt from '../locales/pt-BR/components/SubjectManagerButton';

const msg = messages(en, pt);

const SubjectManager = lazy(() => import('./SubjectManager').then((m) => m.SubjectManager));

interface Props extends ManagerActions {
  subjects: Subject[];
  modules: StudyModule[];
  target: number | null;
  planStart: string | null;
  phase: StudyPhase;
  offer: Offer | null;
  splits: Map<number, Split>;
  progress: SubjectProgress[];
  items: CycleItem[];
  withProgress: Set<number>;
}

export function SubjectManagerButton(props: Props) {
  const [mode, setMode] = useState<'closed' | 'open' | 'closing'>('closed');
  const trigger = useRef<HTMLButtonElement>(null);

  // Loaded before the dialog mounts, which measures its content to animate.
  const open = () => SubjectManager.need().then(() => setMode('open'), loadFailed);

  const close = () => {
    // Commits a field being typed in before the dialog goes away.
    (document.activeElement as HTMLElement | null)?.blur();
    setMode('closing');
  };

  return (
    <>
      <button ref={trigger} type="button" class="btn gap-1.5" data-cmd="subjects" onClick={open} onPointerEnter={SubjectManager.warm} onFocus={SubjectManager.warm} aria-haspopup="dialog">
        <Settings2 size={14} aria-hidden="true" />
        {msg.manage}
      </button>
      {mode !== 'closed' && (
        <ExpandingDialog
          origin={trigger}
          labelledBy="manager-title"
          closing={mode === 'closing'}
          onRequestClose={close}
          onClosed={() => {
            setMode('closed');
            trigger.current?.focus({ preventScroll: true });
          }}
        >
          <SubjectManager titleId="manager-title" onClose={close} {...props} />
        </ExpandingDialog>
      )}
    </>
  );
}
