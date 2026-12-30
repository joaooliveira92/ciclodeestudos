import { useEffect, useState } from 'preact/hooks';

const KEY = 'ciclo-pre-theme';

const stored = () => {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
};

/** Also colours the browser's own bar. `index.html` does the same before the first paint. */
function paint(light: boolean) {
  document.documentElement.classList.toggle('light', light);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', light ? '#fafafa' : '#000000');
}

/** Follows the system until the visitor picks a theme. */
export function useTheme() {
  const [light, setLight] = useState(() => document.documentElement.classList.contains('light'));

  useEffect(() => {
    const system = matchMedia('(prefers-color-scheme: light)');
    const follow = () => {
      if (stored()) return;
      paint(system.matches);
      setLight(system.matches);
    };
    system.addEventListener('change', follow);
    return () => system.removeEventListener('change', follow);
  }, []);

  const toggle = () => {
    const next = !light;
    paint(next);
    try {
      localStorage.setItem(KEY, next ? 'light' : 'dark');
    } catch {
      // The choice simply isn't remembered when storage is blocked.
    }
    setLight(next);
  };
  return { light, toggle };
}
