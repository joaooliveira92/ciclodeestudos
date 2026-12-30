import { useEffect, useState } from 'preact/hooks';

export type View = 'ciclo' | 'execucao';

const fromHash = (): View => (location.hash === '#execucao' ? 'execucao' : 'ciclo');

/** The open tab lives in the URL hash, so reload and back/forward keep it. */
export function useView(): View {
  const [view, setView] = useState(fromHash);
  useEffect(() => {
    const onChange = () => setView(fromHash());
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return view;
}
