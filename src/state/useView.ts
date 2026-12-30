import { useEffect, useState } from 'preact/hooks';

export const EXECUTION_VIEWS = ['execucao', 'registro', 'questoes', 'estatisticas', 'perfil'] as const;

export type View = 'ciclo' | (typeof EXECUTION_VIEWS)[number];

const fromHash = (): View => EXECUTION_VIEWS.find((view) => location.hash === `#${view}`) ?? 'ciclo';

/** The open page lives in the URL hash, so reload and back/forward keep it. */
export function useView(): View {
  const [view, setView] = useState(fromHash);
  useEffect(() => {
    const onChange = () => {
      setView(fromHash());
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return view;
}
