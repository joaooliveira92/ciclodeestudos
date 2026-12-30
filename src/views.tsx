import { lazy } from './lazy';
import type { View } from './state/useView';

// Holds the page's height while its code arrives.
const loading = (
  <p class="min-h-screen p-10 text-center text-fg-3" role="status">
    Carregando...
  </p>
);

export const QuestionControl = lazy(() => import('./components/QuestionControl').then((m) => m.QuestionControl), loading);
/** The four "Execução" pages share one file, to keep requests few. */
export const ExecutionViews = lazy(() => import('./components/ExecutionViews').then((m) => m.ExecutionViews), loading);

export function preloadView(view: View) {
  if (view === 'questoes') QuestionControl.warm();
  else if (view !== 'ciclo') ExecutionViews.warm();
}
