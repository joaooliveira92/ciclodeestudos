import type { AppState } from '../db/types';
import type { buildCycle } from '../domain/calc';
import { emptyProgress } from '../domain/progress';
import type { StudyCycleActions } from '../state/useStudyCycle';
import type { View } from '../state/useView';
import { CheckpointControlList } from './CheckpointControlList';
import { QuestionStats } from './QuestionStats';
import { ResumeCursorBar } from './ResumeCursorBar';
import { StudentProfileCard } from './StudentProfileCard';
import { SubjectProgressTable } from './SubjectProgressTable';

interface Props {
  view: Exclude<View, 'ciclo' | 'questoes'>;
  state: AppState;
  cycle: ReturnType<typeof buildCycle>;
  actions: StudyCycleActions;
}

export function ExecutionViews({ view, state, cycle, actions }: Props) {
  const progressOf = (id: number) => state.progress.find((p) => p.subject_id === id) ?? emptyProgress(id);
  const progressList = { items: cycle.items, progressOf, onChange: actions.updateSubjectProgress };

  if (view === 'perfil') {
    return <StudentProfileCard profile={state.profile} weekly={cycle.weekly} onChange={actions.updateProfile} />;
  }
  if (view === 'registro') return <CheckpointControlList {...progressList} />;
  if (view === 'estatisticas') return <QuestionStats questions={state.questions} subjects={state.subjects} gaps={state.config.review_gaps} />;
  return (
    <>
      <ResumeCursorBar cursor={state.cursor} items={cycle.items} onChange={actions.updateCursor} onAdvance={actions.advanceCursorBlock} />
      <SubjectProgressTable {...progressList} />
    </>
  );
}
