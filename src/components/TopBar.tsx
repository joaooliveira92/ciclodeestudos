import { Moon, RotateCcw, Sun } from 'lucide-preact';
import { useState } from 'preact/hooks';
import { lazy, LOAD_ERROR } from '../lazy';
import type { SaveStatus } from '../state/useStudyCycle';
import type { View } from '../state/useView';
import { MainNav } from './MainNav';

const Modal = lazy(() => import('./Modal').then((m) => m.Modal));

const STATUS: Record<SaveStatus, { label: string; dot: string }> = {
  saved: { label: 'Salvo no OPFS', dot: 'bg-ok' },
  syncing: { label: 'Sincronizando...', dot: 'bg-warn' },
  error: { label: 'Erro ao salvar', dot: 'bg-danger' },
  unsupported: { label: 'Modo em memória (OPFS indisponível)', dot: 'bg-danger' },
  locked_other_tab: { label: 'Modo em memória (outra aba aberta)', dot: 'bg-danger' },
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

export function TopBar({ view, status, onReset }: { view: View; status: SaveStatus; onReset: () => void }) {
  const [confirming, setConfirming] = useState(false);
  // Mounted closed on hover or focus, so the dialog's code is there and it can animate in.
  const [armed, setArmed] = useState(false);
  const arm = () => setArmed(true);
  const theme = useTheme();
  const { label, dot } = STATUS[status];
  const isFallback = status === 'unsupported' || status === 'locked_other_tab';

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
          <button type="button" class="btn max-sm:w-8 max-sm:px-0" onClick={() => Modal.preload().then(() => (arm(), setConfirming(true)), () => alert(LOAD_ERROR))}
            onPointerEnter={() => (Modal.warm(), arm())}
            onFocus={() => (Modal.warm(), arm())}
            aria-label="Restaurar padrões" title="Restaurar padrões">
            <RotateCcw size={14} aria-hidden="true" />
            <span class="max-sm:hidden">Restaurar padrões</span>
          </button>
          {armed && (
            <Modal
              open={confirming}
              onClose={() => setConfirming(false)}
              title="Restaurar padrões?"
              description="Apaga disciplinas, módulos, horas, perfil, avanço e todo o histórico de questões. Não há como desfazer."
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
        </div>
      </div>
      <MainNav current={view} className="flex justify-center border-t border-line py-1.5 lg:hidden" />
      {isFallback && (
        <p class="absolute inset-x-0 top-full border-b border-line bg-panel px-4 py-1.5 text-center text-xs text-warn md:hidden">
          {label}
        </p>
      )}
    </header>
  );
}
