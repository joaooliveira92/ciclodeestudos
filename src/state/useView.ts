import { useEffect, useState } from 'preact/hooks';
import legacy from '../locales/pt-BR/legacy';

export const PROGRESS_VIEWS = ['progress'] as const;
export const ACTIVITY_VIEWS = ['activities', 'history', 'timeline', 'annual'] as const;
/** Reached from the activity pages, without tabs of their own. */
export const ACTIVITY_FORMS = ['new-activity', 'activity'] as const;

const PAGES = ['today', ...PROGRESS_VIEWS, ...ACTIVITY_VIEWS, ...ACTIVITY_FORMS, 'statistics', 'mocks', 'length', 'catalog'] as const;

export type View = 'cycle' | 'questions' | (typeof PAGES)[number];

/** `#questions/3` opens the questions of subject 3, `#statistics/3,5` the statistics of subjects 3 and 5, `#activity/3` activity 3,
 * `#history/3/7` the history of topic 7 of subject 3. */
function fromHash() {
  const [written, argument, topic] = location.hash.slice(1).split('/');
  const name = (legacy.views as Record<string, string>)[written] ?? written;
  const view: View = name === 'questions' ? name : (PAGES.find((v) => v === name) ?? 'cycle');
  const narrows = view === 'questions' || view === 'history';
  return {
    view,
    subjectId: narrows && argument ? Number(argument) : null,
    subjectIds: view === 'statistics' && argument ? argument.split(',').map(Number) : [],
    topicId: view === 'history' && topic ? Number(topic) : null,
    activityId: view === 'activity' ? Number(argument) : null,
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
    // The address can have changed between the first render and this effect, and nothing else would say so.
    onChange();
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return route;
}
