import type { AppState } from '../db/types';
import type { buildCycle } from '../domain/calc';
import type { SessionResult } from '../domain/practice';
import { emptyProgress } from '../domain/progress';
import type { StudyCycleActions } from '../state/useStudyCycle';
import type { View } from '../state/useView';
import { ActivityCalendar } from './ActivityCalendar';
import { ActivityEdit, ActivityNew } from './ActivityForms';
import { ActivityHistory } from './ActivityHistory';
import { CheckpointControlList } from './CheckpointControlList';
import { lazy } from '../lazy';
import { PageSkeleton } from './PageSkeleton';
import { ResumeCursorBar } from './ResumeCursorBar';
import { StudentProfileCard } from './StudentProfileCard';
import { SubjectProgressTable } from './SubjectProgressTable';

// The charts are by far the largest part of Execução, and the other pages have no use for them.
const QuestionStats = lazy(
  () => import('./QuestionStats').then((m) => m.QuestionStats),
  <PageSkeleton />,
);

const Tracking = lazy(() => import('./Tracking').then((m) => m.Tracking), <PageSkeleton />);

interface Props {
  subjectId: number | null;
  activityId: number | null;
  view: Exclude<View, 'ciclo' | 'questoes'>;
  state: AppState;
  cycle: ReturnType<typeof buildCycle>;
  sessions: SessionResult[];
  actions: StudyCycleActions;
}

export function ExecutionViews({ view, subjectId, activityId, state, cycle, sessions, actions }: Props) {
  const progressOf = (id: number) => state.progress.find((p) => p.subject_id === id) ?? emptyProgress(id);
  const progressList = { items: cycle.items, progressOf, onChange: actions.updateSubjectProgress };

  if (view === 'perfil') {
    return <StudentProfileCard profile={state.profile} weekly={cycle.weekly} onChange={actions.updateProfile} />;
  }
  if (view === 'atividades') return <ActivityCalendar activities={state.activities} />;
  if (view === 'historico') return <ActivityHistory activities={state.activities} />;
  if (view === 'nova-atividade') return <ActivityNew onAdd={actions.addActivity} />;
  if (view === 'atividade') {
    return (
      <ActivityEdit
        key={activityId}
        activity={state.activities.find((a) => a.id === activityId)}
        onSave={actions.updateActivity}
        onDelete={actions.deleteActivity}
      />
    );
  }
  if (view === 'acompanhamento') return <Tracking subjects={state.subjects} studyLog={state.studyLog} />;
  if (view === 'registro') return <CheckpointControlList {...progressList} />;
  if (view === 'estatisticas') {
    return (
      <QuestionStats
        questions={state.questions}
        subjects={state.subjects}
        gaps={state.config.review_gaps}
        target={state.config.accuracy_target}
        days={state.days}
        profile={state.profile}
        studyLog={state.studyLog}
        sessions={sessions}
        subjectId={subjectId}
      />
    );
  }
  return (
    <>
      <ResumeCursorBar cursor={state.cursor} items={cycle.items} onChange={actions.updateCursor} onAdvance={actions.advanceCursorBlock} />
      <SubjectProgressTable {...progressList} />
    </>
  );
}
