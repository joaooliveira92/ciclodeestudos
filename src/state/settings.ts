export type SettingsSection = 'materias' | 'revisoes' | 'meta' | 'cronometro' | 'perfil' | 'aparencia' | 'idioma' | 'dados';

/** A button of the data section, pressed as soon as it shows. */
export type SettingsAction = 'settings-export' | 'settings-import' | 'settings-reset';

type Listener = (section: SettingsSection, action?: SettingsAction) => void;

let listener: Listener | null = null;

/** Opens the settings at a section, from anywhere in the app. The top bar listens. */
export const openSettings: Listener = (section, action) => listener?.(section, action);

export function onOpenSettings(next: Listener) {
  listener = next;
  return () => void (listener = null);
}

const REOPEN = 'ciclo-pre-settings';

/** Asks the next load of the page to open the settings at `section`. */
export function reopenAfterReload(section: SettingsSection) {
  try {
    sessionStorage.setItem(REOPEN, section);
  } catch {
    // Without storage the page simply opens with the settings closed.
  }
}

export function takeReopened(): SettingsSection | null {
  try {
    const section = sessionStorage.getItem(REOPEN) as SettingsSection | null;
    sessionStorage.removeItem(REOPEN);
    return section;
  } catch {
    return null;
  }
}
