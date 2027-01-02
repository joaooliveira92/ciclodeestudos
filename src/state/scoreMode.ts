import { useState } from 'preact/hooks';
import type { ScoreMode } from '../domain/questions';
import { STORAGE_ID } from '../i18n/storage';

/** Kept per device, like the theme: it changes how results are shown, never what is stored. */
const KEY = `${STORAGE_ID}.score`;

function load(): ScoreMode {
  try {
    return localStorage.getItem(KEY) === 'net' ? 'net' : 'normal';
  } catch {
    return 'normal';
  }
}

export function useScoreMode() {
  const [mode, setMode] = useState(load);
  const choose = (next: ScoreMode) => {
    setMode(next);
    try {
      localStorage.setItem(KEY, next);
    } catch {
      // Without storage it lasts until the page is left.
    }
  };
  return [mode, choose] as const;
}
