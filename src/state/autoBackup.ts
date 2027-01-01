/**
 * Writes the backup to a file the student picked, after each change. Only Chromium browsers on computers can
 * hold on to a file like this; elsewhere the mode stays `unsupported` and nothing of it is offered.
 */
import { useEffect, useState } from 'preact/hooks';
import type { AppState, Backup } from '../db/types';
import { hasHistory } from '../domain/backup';
import { todayInSaoPaulo } from '../domain/date';
import { noteBackup } from './backupLog';
import { STORAGE_ID } from '../i18n/storage';

type Permission = { mode: 'readwrite' };

/** What TypeScript's DOM types leave out. */
interface FileHandle extends FileSystemFileHandle {
  queryPermission(options: Permission): Promise<PermissionState>;
  requestPermission(options: Permission): Promise<PermissionState>;
}

type Picker = (options: { suggestedName: string; types: { accept: Record<string, string[]> }[] }) => Promise<FileHandle>;

const picker = () => (window as unknown as { showSaveFilePicker?: Picker }).showSaveFilePicker;

export type AutoBackupMode = 'unsupported' | 'loading' | 'off' | 'on' | 'paused' | 'failed';

interface AutoBackup {
  mode: AutoBackupMode;
  /** The file's name; empty without one. */
  name: string;
  /** Grows when a file is picked, so that it is written at once. */
  picked: number;
}

let handle: FileHandle | null = null;
let current: AutoBackup = { mode: 'unsupported', name: '', picked: 0 };
const listeners = new Set<() => void>();

function set(next: Partial<AutoBackup>) {
  current = { ...current, ...next };
  listeners.forEach((listener) => listener());
}

/** The handle can't be a string, so it can't live in `localStorage`. */
function stored<T>(mode: IDBTransactionMode, ask: (store: IDBObjectStore) => IDBRequest<T>) {
  return new Promise<T>((resolve, reject) => {
    const open = indexedDB.open(`${STORAGE_ID}.auto-backup`, 1);
    open.onupgradeneeded = () => open.result.createObjectStore('file');
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const transaction = open.result.transaction('file', mode);
      const request = ask(transaction.objectStore('file'));
      transaction.oncomplete = () => {
        open.result.close();
        resolve(request.result);
      };
      transaction.onabort = () => reject(transaction.error);
    };
  });
}

let loaded = false;

/** Finds the file picked on an earlier visit. */
async function load() {
  if (loaded || typeof window === 'undefined' || !picker()) return;
  loaded = true;
  set({ mode: 'loading' });
  try {
    const found = await stored<FileHandle | undefined>('readonly', (store) => store.get('handle'));
    if (!found) return set({ mode: 'off' });
    handle = found;
    const granted = (await found.queryPermission({ mode: 'readwrite' })) === 'granted';
    set({ mode: granted ? 'on' : 'paused', name: found.name });
  } catch {
    set({ mode: 'off' });
  }
}

let writing: Promise<void> = Promise.resolve();

/** One write at a time, each with what is stored when its turn comes. */
function write(read: () => Promise<Backup>) {
  writing = writing.then(async () => {
    const file = handle;
    if (!file) return;
    try {
      const data = JSON.stringify(await read());
      // The browser swaps the new contents in on `close`, so a write cut short leaves the old file.
      const stream = await file.createWritable();
      await stream.write(data);
      await stream.close();
      if (handle !== file) return;
      noteBackup(todayInSaoPaulo());
      set({ mode: 'on' });
    } catch (error) {
      if (handle === file) set({ mode: (error as Error).name === 'NotAllowedError' ? 'paused' : 'failed' });
    }
  });
}

/** Asks for the file. Closing the picker changes nothing. */
export async function chooseAutoBackup() {
  let file: FileHandle;
  try {
    file = await picker()!({ suggestedName: `${STORAGE_ID}-auto.json`, types: [{ accept: { 'application/json': ['.json'] } }] });
  } catch {
    return;
  }
  handle = file;
  set({ mode: 'on', name: file.name, picked: current.picked + 1 });
  // Without storage the choice lasts until a reload.
  await stored('readwrite', (store) => store.put(file, 'handle')).catch(() => {});
}

/** Asks again for the right to write, which a browser may drop between visits. Needs a click. */
export async function resumeAutoBackup() {
  if (!handle) return;
  const granted = (await handle.requestPermission({ mode: 'readwrite' }).catch(() => 'denied')) === 'granted';
  set({ mode: granted ? 'on' : 'paused', picked: current.picked + 1 });
}

/** Returns whether there was a file to let go of. */
export function stopAutoBackup() {
  if (!handle) return false;
  handle = null;
  set({ mode: 'off', name: '' });
  void stored('readwrite', (store) => store.delete('handle')).catch(() => {});
  return true;
}

export function useAutoBackupStatus() {
  const [status, setStatus] = useState(current);
  useEffect(() => {
    const listener = () => setStatus(current);
    listeners.add(listener);
    listener();
    void load();
    return () => void listeners.delete(listener);
  }, []);
  return status;
}

/** Long enough for a burst of edits to make one write. */
const SETTLE_MS = 1000;

/** Keeps the picked file up to date with the stored data. */
export function useAutoBackup(state: AppState | null, read: () => Promise<Backup>) {
  const { mode, picked } = useAutoBackupStatus();
  const writable = mode === 'on' || mode === 'failed';
  useEffect(() => {
    // An empty history is never written: it could replace the only copy of a full one.
    if (!writable || !state || !hasHistory(state)) return;
    const timer = setTimeout(() => write(read), SETTLE_MS);
    return () => clearTimeout(timer);
  }, [state, writable, picked]);
}
