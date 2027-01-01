import { useEffect, useState } from 'preact/hooks';
import { STORAGE_ID } from '../i18n/storage';

/** Kept per device, like the theme: a backup file says nothing about where else copies were made. */
const KEYS = { last: `${STORAGE_ID}.backup-on`, snoozed: `${STORAGE_ID}.backup-snoozed` };

function load(key: string) {
  try {
    const value = localStorage.getItem(key);
    return value !== null && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : null;
  } catch {
    return null;
  }
}

let log = { last: load(KEYS.last), snoozed: load(KEYS.snoozed) };
const listeners = new Set<() => void>();

function note(entry: keyof typeof KEYS, date: string) {
  log = { ...log, [entry]: date };
  try {
    localStorage.setItem(KEYS[entry], date);
  } catch {
    // Without storage it is remembered until a reload.
  }
  listeners.forEach((listener) => listener());
}

export const noteBackup = (date: string) => note('last', date);
export const snoozeBackup = (date: string) => note('snoozed', date);

export function useBackupLog() {
  const [current, setCurrent] = useState(log);
  useEffect(() => {
    const listener = () => setCurrent(log);
    listeners.add(listener);
    listener();
    return () => void listeners.delete(listener);
  }, []);
  return current;
}

/** Whether the browser may delete the data. Only a plain "no" counts: one that can't say is left alone. */
export function useMayDiscard() {
  const [mayDiscard, setMayDiscard] = useState(false);
  useEffect(() => {
    navigator.storage?.persisted?.().then((kept) => setMayDiscard(!kept), () => {});
  }, []);
  return mayDiscard;
}
