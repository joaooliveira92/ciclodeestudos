import { useEffect, useState } from 'preact/hooks';

export const EXECUTION_VIEWS = ['execucao', 'acompanhamento', 'registro', 'estatisticas', 'perfil'] as const;

export const ACTIVITY_VIEWS = ['atividades', 'historico'] as const;
/** Reached from the two above, not listed in the menu. */
export const ACTIVITY_FORMS = ['nova-atividade', 'atividade'] as const;

const PAGES = [...EXECUTION_VIEWS, ...ACTIVITY_VIEWS, ...ACTIVITY_FORMS] as const;

export type View = 'ciclo' | 'questoes' | (typeof PAGES)[number];

/** `#questoes/3` opens the questions of subject 3, `#estatisticas/3` its statistics, `#atividade/3` activity 3. */
function fromHash() {
  const [name, argument] = location.hash.slice(1).split('/');
  const view: View = name === 'questoes' ? name : (PAGES.find((v) => v === name) ?? 'ciclo');
  const narrows = view === 'questoes' || view === 'estatisticas';
  return {
    view,
    subjectId: narrows && argument ? Number(argument) : null,
    activityId: view === 'atividade' ? Number(argument) : null,
  };
}

/** The open page lives in the URL hash, so reload and back/forward keep it. */
export function useView() {
  const [route, setRoute] = useState(fromHash);
  useEffect(() => {
    let current = fromHash().view;
    const onChange = () => {
      const next = fromHash();
      // Narrowing the same page to a subject keeps the reader where they are.
      if (next.view !== current) window.scrollTo(0, 0);
      current = next.view;
      setRoute(next);
    };
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return route;
}
