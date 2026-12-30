import type { AppState } from '../db/types';
import type { buildCycle } from '../domain/calc';
import { emptyProgress } from '../domain/progress';
import type { StudyCycleActions } from '../state/useStudyCycle';
import type { View } from '../state/useView';
import { CheckpointControlList } from './CheckpointControlList';
import { lazy } from '../lazy';
import { ResumeCursorBar } from './ResumeCursorBar';
import { StudentProfileCard } from './StudentProfileCard';
import { SubjectProgressTable } from './SubjectProgressTable';

// The charts are by far the largest part of Execução, and the other pages have no use for them.
const QuestionStats = lazy(
  () => import('./QuestionStats').then((m) => m.QuestionStats),
  <p class="min-h-screen p-10 text-center text-fg-3">Carregando...</p>,
);

interface Props {
  subjectId: number | null;
  view: Exclude<View, 'ciclo' | 'questoes'>;
  state: AppState;
  cycle: ReturnType<typeof buildCycle>;
  actions: StudyCycleActions;
}

export function ExecutionViews({ view, subjectId, state, cycle, actions }: Props) {
  const progressOf = (id: number) => state.progress.find((p) => p.subject_id === id) ?? emptyProgress(id);
  const progressList = { items: cycle.items, progressOf, onChange: actions.updateSubjectProgress };

  if (view === 'perfil') {
    return <StudentProfileCard profile={state.profile} weekly={cycle.weekly} onChange={actions.updateProfile} />;
  }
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
