export type SettingsSection = 'materias' | 'revisoes' | 'meta' | 'perfil' | 'aparencia' | 'dados';

let listener: ((section: SettingsSection) => void) | null = null;

/** Opens the settings at a section, from anywhere in the app. The top bar listens. */
export const openSettings = (section: SettingsSection) => listener?.(section);

export function onOpenSettings(next: (section: SettingsSection) => void) {
  listener = next;
  return () => void (listener = null);
}
