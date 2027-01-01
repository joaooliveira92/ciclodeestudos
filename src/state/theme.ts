import { useEffect, useState } from 'preact/hooks';
import { STORAGE_ID } from '../i18n/storage';

const KEY = `${STORAGE_ID}-theme`;

export type ThemeChoice = 'system' | 'light' | 'dark';

/** What the visitor picked, kept here so the choice holds when storage is blocked. */
let choice: ThemeChoice = read();
const listeners = new Set<() => void>();

function read(): ThemeChoice {
  try {
    const stored = localStorage.getItem(KEY);
    return stored === 'light' || stored === 'dark' ? stored : 'system';
  } catch {
    return 'system';
  }
}

const system = () => matchMedia('(prefers-color-scheme: light)');
const isLight = () => (choice === 'system' ? system().matches : choice === 'light');

/** Also colours the browser's own bar. `index.html` does the same before the first paint. */
function paint() {
  const light = isLight();
  document.documentElement.classList.toggle('light', light);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', light ? '#fafafa' : '#000000');
  listeners.forEach((listener) => listener());
}

function choose(next: ThemeChoice) {
  choice = next;
  try {
    if (next === 'system') localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, next);
  } catch {
    // The choice simply isn't remembered when storage is blocked.
  }
  paint();
}

/** Follows the system until the visitor picks a theme. */
export function useTheme() {
  const [, render] = useState(0);

  useEffect(() => {
    const listener = () => render((n) => n + 1);
    const media = system();
    listeners.add(listener);
    media.addEventListener('change', paint);
    return () => {
      listeners.delete(listener);
      media.removeEventListener('change', paint);
    };
  }, []);

  const light = isLight();
  return { light, choice, choose, toggle: () => choose(light ? 'dark' : 'light') };
}
