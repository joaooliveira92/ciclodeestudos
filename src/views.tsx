import { PageSkeleton } from './components/PageSkeleton';
import { lazy } from './lazy';
import type { View } from './state/useView';

const loading = <PageSkeleton />;

export const QuestionControl = lazy(() => import('./components/QuestionControl').then((m) => m.QuestionControl), loading);
/** The activity, progress and statistics pages share one file, to keep requests few. */
export const ExecutionViews = lazy(() => import('./components/ExecutionViews').then((m) => m.ExecutionViews), loading);
/** The calendar library is only needed once a date is being picked. Declared here to be warmed with the rest. */
export const DatePopup = lazy(() => import('./components/DatePopup').then((m) => m.DatePopup));

export function preloadView(view: View) {
  if (view === 'questoes') QuestionControl.warm();
  else if (view !== 'ciclo') ExecutionViews.warm();
}
