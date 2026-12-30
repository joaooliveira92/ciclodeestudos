import { Moon, Sun } from 'lucide-preact';
import { useRef, useState } from 'preact/hooks';
import { lazy, LOAD_ERROR } from '../lazy';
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

function useTheme() {
  const [light, setLight] = useState(() => document.documentElement.classList.contains('light'));
  const toggle = () => {
    const next = !light;
    document.documentElement.classList.toggle('light', next);
    try {
      localStorage.setItem('ciclo-pre-theme', next ? 'light' : 'dark');
    } catch {
      // The choice simply isn't remembered when storage is blocked.
    }
    setLight(next);
  };
  return { light, toggle };
}

interface Props extends SettingsActions {
  view: View;
  status: SaveStatus;
  subjects: Subject[];
  questions: QuestionTopic[];
  reviewGaps: number[];
  onSetReviewGaps: (gaps: number[]) => void;
  onReset: () => void;
  accuracyTarget: number;
  onSetAccuracyTarget: (percent: number) => void;
}

export function TopBar({ view, status, subjects, questions, reviewGaps, onSetReviewGaps, onReset, accuracyTarget, onSetAccuracyTarget, ...settingsActions }: Props) {
  const [settings, setSettings] = useState<'closed' | 'open' | 'closing'>('closed');
  const settingsButton = useRef<HTMLButtonElement>(null);
  // Loaded before the dialog mounts, which measures its content to animate.
  const openSettings = () => SettingsDialog.preload().then(() => setSettings('open'), () => alert(LOAD_ERROR));
  const closeSettings = () => {
    // Commits a field being typed in before the dialog goes away.
    (document.activeElement as HTMLElement | null)?.blur();
    setSettings('closing');
  };
  const [confirming, setConfirming] = useState(false);
  const [editingGaps, setEditingGaps] = useState(false);
  const [editingTarget, setEditingTarget] = useState(false);
  // Mounted closed on hover or focus, so the dialog's code is there and it can animate in.
  const [armed, setArmed] = useState(false);
  const arm = () => setArmed(true);
  const theme = useTheme();
  const { label, dot } = STATUS[status];

  return (
    <header class="sticky top-0 z-10 border-b border-line bg-white/80 backdrop-blur-md [html:not(.light)_&]:bg-black/80">
      <div class="shell flex h-14 items-center justify-between gap-2 sm:gap-4">
        <div class="flex min-w-0 items-center gap-2.5">
          <span class="truncate font-semibold">ProfDiogoMoreira.com.br</span>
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
            title={theme.light ? 'Ativar tema escuro' : 'Ativar tema claro'}
          >
            {theme.light ? <Moon size={14} aria-hidden="true" /> : <Sun size={14} aria-hidden="true" />}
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
              Promise.all([Modal.preload(), ReviewGapsForm.preload()]).then(
                () => (arm(), setEditingGaps(true)),
                () => alert(LOAD_ERROR),
              )
            }
            onAccuracyTarget={() =>
              Promise.all([Modal.preload(), AccuracyTargetForm.preload()]).then(
                () => (arm(), setEditingTarget(true)),
                () => alert(LOAD_ERROR),
              )
            }
            onReset={() => Modal.preload().then(() => (arm(), setConfirming(true)), () => alert(LOAD_ERROR))}
          />
          {armed && (
            <Modal
              open={confirming}
              onClose={() => setConfirming(false)}
              title="Restaurar padrões?"
              description="Apaga disciplinas, módulos, horas, perfil, avanço, intervalos de revisão, meta de acerto e todo o histórico de questões e de horas estudadas. Não há como desfazer."
            >
              <div class="mt-5 flex justify-end gap-2">
                <button type="button" class="btn" onClick={() => setConfirming(false)}>
                  Cancelar
                </button>
                <button
                  type="button"
                  class="btn border-danger! text-danger!"
                  onClick={() => {
                    setConfirming(false);
                    onReset();
                  }}
                >
                  Apagar tudo
                </button>
              </div>
            </Modal>
          )}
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
    </header>
  );
}
