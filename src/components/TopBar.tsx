import { Keyboard, Moon, Sun } from 'lucide-preact';
import { useRef, useState } from 'preact/hooks';
import { lazy, loadFailed } from '../lazy';
import { confirm } from '../state/confirm';
import { useTheme } from '../state/theme';
import { downloadBackup, restoreBackup } from '../backup';
import type { Backup } from '../db/types';
import type { QuestionTopic, Subject } from '../db/types';
import type { SaveStatus } from '../state/useStudyCycle';
import type { View } from '../state/useView';
import { ExpandingDialog } from './ExpandingDialog';
import { MainNav } from './MainNav';
import { SettingsMenu } from './SettingsMenu';
import type { SettingsActions } from './SettingsDialog';

const Modal = lazy(() => import('./Modal').then((m) => m.Modal));
const ReviewGapsForm = lazy(() => import('./ReviewGapsForm').then((m) => m.ReviewGapsForm));
const AccuracyTargetForm = lazy(() => import('./AccuracyTargetForm').then((m) => m.AccuracyTargetForm));
const SettingsDialog = lazy(() => import('./SettingsDialog').then((m) => m.SettingsDialog));

const STATUS: Record<SaveStatus, { label: string; dot: string }> = {
  saved: { label: 'Salvo no OPFS', dot: 'bg-ok' },
  syncing: { label: 'Sincronizando...', dot: 'bg-warn' },
  error: { label: 'Erro ao salvar', dot: 'bg-danger' },
};

interface Props extends SettingsActions {
  view: View;
  status: SaveStatus;
  subjects: Subject[];
  questions: QuestionTopic[];
  reviewGaps: number[];
  onSetReviewGaps: (gaps: number[]) => void;
  onReset: () => void;
  onExport: () => Promise<Backup>;
  onImport: (data: unknown) => Promise<void>;
  accuracyTarget: number;
  onSetAccuracyTarget: (percent: number) => void;
}

export function TopBar({ view, status, subjects, questions, reviewGaps, onSetReviewGaps, onReset, onExport, onImport, accuracyTarget, onSetAccuracyTarget, ...settingsActions }: Props) {
  const [settings, setSettings] = useState<'closed' | 'open' | 'closing'>('closed');
  const settingsButton = useRef<HTMLButtonElement>(null);
  // Loaded before the dialog mounts, which measures its content to animate.
  const openSettings = () => SettingsDialog.need().then(() => setSettings('open'), loadFailed);
  const closeSettings = () => {
    // Commits a field being typed in before the dialog goes away.
    (document.activeElement as HTMLElement | null)?.blur();
    setSettings('closing');
  };
  const [editingGaps, setEditingGaps] = useState(false);
  const [editingTarget, setEditingTarget] = useState(false);
  // Mounted closed on hover or focus, so the dialog's code is there and it can animate in.
  const [armed, setArmed] = useState(false);
  const arm = () => setArmed(true);
  const theme = useTheme();
  const backupFile = useRef<HTMLInputElement>(null);
  const { label, dot } = STATUS[status];

  return (
    <header class="top-bar sticky top-0 z-10 border-b border-line bg-white/80 backdrop-blur-md [html:not(.light)_&]:bg-black/80">
      <div class="shell flex h-14 items-center justify-between gap-2 sm:gap-4">
        <div class="flex min-w-0 items-center gap-2.5">
          <abbr class="truncate font-semibold no-underline" title="Outro Ciclo de Estudos">OCE</abbr>
          <span class="hidden text-fg-3 lg:inline" aria-hidden="true">
            /
          </span>
          <MainNav current={view} className="hidden lg:block" />
        </div>
        <div class="flex shrink-0 items-center gap-2">
          <p class="mr-1 flex items-center gap-2 text-xs text-fg-2" role="status" title={label}>
            <span class={`size-1.5 rounded-full ${dot}`} aria-hidden="true" />
            <span class="sr-only md:not-sr-only">{label}</span>
          </p>
          <button
            type="button"
            class="btn w-8 px-0!"
            onClick={theme.toggle}
            aria-label={theme.light ? 'Ativar tema escuro' : 'Ativar tema claro'}
            data-cmd="theme"
          >
            <span key={String(theme.light)} class="icon-swap">
              {theme.light ? <Moon size={14} aria-hidden="true" /> : <Sun size={14} aria-hidden="true" />}
            </span>
          </button>
          <button type="button" class="btn w-8 px-0! max-sm:hidden pointer-coarse:hidden" aria-label="Atalhos de teclado" data-cmd="help">
            <Keyboard size={14} aria-hidden="true" />
          </button>
          <SettingsMenu
            triggerRef={settingsButton}
            onIntent={() => {
              SettingsDialog.warm();
              Modal.warm();
              ReviewGapsForm.warm();
              AccuracyTargetForm.warm();
              arm();
            }}
            onSubjects={openSettings}
            onReviewGaps={() =>
              Promise.all([Modal.need(), ReviewGapsForm.need()]).then(
                () => (arm(), setEditingGaps(true)),
                loadFailed,
              )
            }
            onAccuracyTarget={() =>
              Promise.all([Modal.need(), AccuracyTargetForm.need()]).then(
                () => (arm(), setEditingTarget(true)),
                loadFailed,
              )
            }
            onExport={() => void downloadBackup(onExport)}
            onImport={() => backupFile.current!.click()}
            onReset={() =>
              void confirm({
                title: 'Restaurar padrões?',
                description:
                  'Apaga disciplinas, módulos, horas, perfil, avanço, intervalos de revisão, meta de acerto e todo o histórico de questões e de horas estudadas. Não há como desfazer.',
                confirmLabel: 'Apagar tudo',
              }).then((yes) => yes && onReset())
            }
          />
          <input
            ref={backupFile}
            type="file"
            class="hidden"
            accept="application/json,.json"
            aria-label="Arquivo de backup"
            onChange={(e) => {
              const input = e.currentTarget;
              const file = input.files?.[0];
              // Emptied, so that picking the same file again is noticed.
              input.value = '';
              if (file) void restoreBackup(file, onImport);
            }}
          />
          {armed && (
            <Modal
              open={editingGaps}
              onClose={() => setEditingGaps(false)}
              title="Intervalos de revisão"
              description="Quantos dias depois da passagem anterior vence cada revisão."
            >
              <ReviewGapsForm
                gaps={reviewGaps}
                onCancel={() => setEditingGaps(false)}
                onSave={(gaps) => {
                  setEditingGaps(false);
                  onSetReviewGaps(gaps);
                }}
              />
            </Modal>
          )}
          {armed && (
            <Modal
              open={editingTarget}
              onClose={() => setEditingTarget(false)}
              title="Meta de acerto"
              description="O percentual de acerto que você quer alcançar. As cores, os pontos em jogo e os gráficos usam esta meta."
            >
              <AccuracyTargetForm
                target={accuracyTarget}
                onCancel={() => setEditingTarget(false)}
                onSave={(percent) => {
                  setEditingTarget(false);
                  onSetAccuracyTarget(percent);
                }}
              />
            </Modal>
          )}
          {settings !== 'closed' && (
            <ExpandingDialog
              origin={settingsButton}
              labelledBy="settings-title"
              closing={settings === 'closing'}
              onRequestClose={closeSettings}
              onClosed={() => {
                setSettings('closed');
                settingsButton.current?.focus({ preventScroll: true });
              }}
            >
              <SettingsDialog
                titleId="settings-title"
                subjects={subjects}
                questions={questions}
                onClose={closeSettings}
                {...settingsActions}
              />
            </ExpandingDialog>
          )}
        </div>
      </div>
      <MainNav current={view} className="flex justify-center border-t border-line py-1.5 lg:hidden" />
      <div class="scroll-progress" aria-hidden="true" />
    </header>
  );
}
