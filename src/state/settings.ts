export type SettingsSection = 'subjects' | 'reviews' | 'target' | 'timer' | 'profile' | 'appearance' | 'language' | 'data';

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
