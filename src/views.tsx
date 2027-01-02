import { PageSkeleton } from './components/PageSkeleton';
import { lazy } from './lazy';
import type { View } from './state/useView';

const loading = <PageSkeleton />;

export const QuestionControl = lazy(() => import('./components/QuestionControl').then((m) => m.QuestionControl), loading);
export const Today = lazy(() => import('./components/Today').then((m) => m.Today), loading);
/** The activity, progress and statistics pages share one file, to keep requests few. */
export const ExecutionViews = lazy(() => import('./components/ExecutionViews').then((m) => m.ExecutionViews), loading);
// Parts of the pages above, declared here so that they are fetched alongside them and not after.
// The charts are by far the largest of these, and the other pages have no use for them.
export const QuestionStats = lazy(() => import('./components/QuestionStats').then((m) => m.QuestionStats), loading);
export const MockExams = lazy(() => import('./components/MockExams').then((m) => m.MockExams), loading);
export const AnnualOverview = lazy(() => import('./components/AnnualOverview').then((m) => m.AnnualOverview), loading);
export const Tracking = lazy(() => import('./components/Tracking').then((m) => m.Tracking), loading);
export const CurriculumView = lazy(() => import('./components/CurriculumView').then((m) => m.CurriculumView), loading);
/** Only a brand-new app needs the first set-up. */
export const OnboardingWizard = lazy(() => import('./components/OnboardingWizard').then((m) => m.OnboardingWizard));
/** The calendar library is only needed once a date is being picked. Declared here to be warmed with the rest. */
export const DatePopup = lazy(() => import('./components/DatePopup').then((m) => m.DatePopup));

const PARTS: Partial<Record<View, { warm: () => void }>> = {
  statistics: QuestionStats,
  mocks: MockExams,
  annual: AnnualOverview,
  timeline: Tracking,
};

export function preloadView(view: View) {
  if (view === 'questions') QuestionControl.warm();
  else if (view === 'today') Today.warm();
  else if (view === 'catalog') CurriculumView.warm();
  else if (view !== 'cycle' && view !== 'length') {
    ExecutionViews.warm();
    PARTS[view]?.warm();
  }
}
