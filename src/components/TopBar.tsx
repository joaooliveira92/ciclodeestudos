import { Keyboard, Moon, Settings, Sun } from 'lucide-preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { lazy, loadFailed } from '../lazy';
import { onOpenSettings, takeReopened, type SettingsAction, type SettingsSection } from '../state/settings';
import { useTheme } from '../state/theme';
import type { SaveStatus } from '../state/useStudyCycle';
import type { View } from '../state/useView';
import { ExpandingDialog } from './ExpandingDialog';
import { MainNav } from './MainNav';
import type { PreferenceProps } from './SettingsDialog';
import { messages } from '../i18n/locale';

const msg = messages(
  {
    status: { saved: 'Alterações salvas', syncing: 'Salvando…', error: 'Erro ao salvar' },
    darkTheme: 'Ativar tema escuro',
    lightTheme: 'Ativar tema claro',
    brand: 'Outro Ciclo de Estudos',
    shortcuts: 'Atalhos de teclado',
    settings: 'Configurações',
  },
  {
    status: { saved: 'Changes saved', syncing: 'Saving…', error: 'Could not save' },
    darkTheme: 'Switch to dark theme',
    lightTheme: 'Switch to light theme',
    brand: 'Another study cycle',
    shortcuts: 'Keyboard shortcuts',
    settings: 'Settings',
  },
);

const SettingsDialog = lazy(() => import('./SettingsDialog').then((m) => m.SettingsDialog));

/** Saving is the normal state, so it is only announced; a failure is also shown. */
const STATUS: Record<SaveStatus, string> = msg.status;

interface Props extends PreferenceProps {
  view: View;
  status: SaveStatus;
}

export function TopBar({ view, status, ...preferences }: Props) {
  const [settings, setSettings] = useState<'closed' | 'open' | 'closing'>('closed');
  const [section, setSection] = useState<SettingsSection>('materias');
  const [action, setAction] = useState<SettingsAction>();
  const settingsButton = useRef<HTMLButtonElement>(null);
  // Loaded before the dialog mounts, which measures its content to animate.
  const openSettings = (at: SettingsSection, run?: SettingsAction) =>
    SettingsDialog.need().then(() => {
      setSection(at);
      setAction(run);
      setSettings('open');
    }, loadFailed);
  const closeSettings = () => {
    // Commits a field being typed in before the dialog goes away.
    (document.activeElement as HTMLElement | null)?.blur();
    setSettings('closing');
  };
  useEffect(() => onOpenSettings((at, run) => void openSettings(at, run)), []);
  // A change of language reloads the page: come back to where it was made.
  useEffect(() => {
    const at = takeReopened();
    if (at) void openSettings(at);
  }, []);
  const theme = useTheme();
  const themeAction = theme.light ? msg.darkTheme : msg.lightTheme;

  return (
    <header class="top-bar sticky top-0 z-10 border-b border-line bg-white/80 backdrop-blur-md [html:not(.light)_&]:bg-black/80">
      <div class="shell flex h-14 items-center justify-between gap-4">
        <div class="flex min-w-0 items-center gap-4">
          <abbr class="truncate font-semibold no-underline" title={msg.brand}>OCE</abbr>
          <MainNav current={view} className="hidden md:block" />
        </div>
        <div class="flex shrink-0 items-center gap-1">
          <p class={status === 'error' ? 'mr-2 flex items-center gap-2 text-xs text-danger' : 'sr-only'} role="status">
            {status === 'error' && <span class="size-1.5 rounded-full bg-danger" aria-hidden="true" />}
            {STATUS[status]}
          </p>
          <button type="button" class="btn w-8 border-transparent! px-0!" onClick={theme.toggle} aria-label={themeAction} data-cmd="theme">
            <span key={String(theme.light)} class="icon-swap">
              {theme.light ? <Moon size={16} aria-hidden="true" /> : <Sun size={16} aria-hidden="true" />}
            </span>
          </button>
          <button type="button" class="btn w-8 border-transparent! px-0! max-sm:hidden pointer-coarse:hidden" aria-label={msg.shortcuts} data-cmd="help">
            <Keyboard size={16} aria-hidden="true" />
          </button>
          <button
            ref={settingsButton}
            type="button"
            class="btn w-8 border-transparent! px-0!"
            aria-label={msg.settings}
            aria-haspopup="dialog"
            data-tip="settings-subjects settings-gaps settings-target settings-export settings-import settings-reset"
            onClick={() => void openSettings('materias')}
            onPointerEnter={SettingsDialog.warm}
            onFocus={SettingsDialog.warm}
          >
            <Settings size={16} aria-hidden="true" />
          </button>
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
              <SettingsDialog titleId="settings-title" initial={section} action={action} onClose={closeSettings} {...preferences} />
            </ExpandingDialog>
          )}
        </div>
      </div>
      <MainNav current={view} className="flex justify-center border-t border-line py-1.5 md:hidden" />
      <div class="scroll-progress" aria-hidden="true" />
    </header>
  );
}
