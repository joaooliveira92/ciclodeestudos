import type { AppState } from '../db/types';
import type { buildCycle } from '../domain/calc';
import type { PracticeResult } from '../domain/practice';
import { datedPasses } from '../domain/stats';
import { emptyProgress } from '../domain/progress';
import type { StudyCycleActions } from '../state/useStudyCycle';
import type { View } from '../state/useView';
import { AnnualOverview, MockExams, QuestionStats, Tracking } from '../views';
import { ActivityCalendar } from './ActivityCalendar';
import { ActivityEdit, ActivityNew } from './ActivityForms';
import { ActivityHistory } from './ActivityHistory';
import { CheckpointControlList } from './CheckpointControlList';
import { ResumeCursorBar } from './ResumeCursorBar';
import { SubjectProgressTable } from './SubjectProgressTable';

interface Props {
  subjectId: number | null;
  activityId: number | null;
  view: Exclude<View, 'hoje' | 'ciclo' | 'questoes'>;
  state: AppState;
  cycle: ReturnType<typeof buildCycle>;
  extra: PracticeResult[];
  actions: StudyCycleActions;
}

export function ExecutionViews({ view, subjectId, activityId, state, cycle, extra, actions }: Props) {
  const progressOf = (id: number) => state.progress.find((p) => p.subject_id === id) ?? emptyProgress(id);
  const progressList = { items: cycle.items, progressOf, onChange: actions.updateSubjectProgress };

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
  if (view === 'simulados') {
    return (
      <MockExams
        exams={state.mockExams}
        target={state.config.accuracy_target}
        onAdd={actions.addMockExam}
        onUpdate={actions.updateMockExam}
        onDelete={actions.deleteMockExam}
      />
    );
  }
  if (view === 'acompanhamento') return <Tracking subjects={state.subjects} studyLog={state.studyLog} />;
  if (view === 'anual') {
    return (
      <AnnualOverview
        availability={state.days}
        subjects={state.subjects}
        studyLog={state.studyLog}
        activities={state.activities}
        passes={datedPasses(state.questions, state.config.review_gaps, extra).dated}
      />
    );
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
        extra={extra}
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
