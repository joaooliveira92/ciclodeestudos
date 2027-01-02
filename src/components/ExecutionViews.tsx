import type { AppState } from '../db/types';
import type { buildCycle } from '../domain/calc';
import type { PracticeResult } from '../domain/practice';
import { datedPasses, type bySubject } from '../domain/stats';
import type { StudyCycleActions } from '../state/useStudyCycle';
import type { View } from '../state/useView';
import { AnnualOverview, MockExams, QuestionStats, Tracking } from '../views';
import { ActivityCalendar } from './ActivityCalendar';
import { ActivityEdit, ActivityNew } from './ActivityForms';
import { ActivityHistory } from './ActivityHistory';
import { ResumeCursorBar } from './ResumeCursorBar';
import { SubjectRanking } from './SubjectRanking';

interface Props {
  subjectId: number | null;
  /** The subjects the statistics are narrowed to; none means all. */
  subjectIds: number[];
  topicId: number | null;
  activityId: number | null;
  view: Exclude<View, 'today' | 'cycle' | 'length' | 'questions'>;
  state: AppState;
  /** The review intervals the screens schedule by, as `reviewSchedule` gives them. */
  gaps: number[];
  cycle: ReturnType<typeof buildCycle>;
  extra: PracticeResult[];
  /** Each subject's results, as `bySubject` gives them. */
  practice: ReturnType<typeof bySubject>;
  actions: StudyCycleActions;
}

export function ExecutionViews({ view, subjectId, subjectIds, topicId, activityId, state, gaps, cycle, extra, practice, actions }: Props) {
  if (view === 'activities') return <ActivityCalendar activities={state.activities} />;
  if (view === 'history') return <ActivityHistory key={`${subjectId}/${topicId}`} activities={state.activities} subjectId={subjectId} topicId={topicId} />;
  if (view === 'new-activity') return <ActivityNew cursor={state.cursor} items={cycle.items} onAdd={actions.addActivity} onAdvance={actions.advanceCursor} />;
  if (view === 'activity') {
    return (
      <ActivityEdit
        key={activityId}
        activity={state.activities.find((a) => a.id === activityId)}
        onSave={actions.updateActivity}
        onDelete={actions.deleteActivity}
      />
    );
  }
  if (view === 'mocks') {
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
  if (view === 'timeline') return <Tracking subjects={state.subjects} studyLog={state.studyLog} />;
  if (view === 'annual') {
    return (
      <AnnualOverview
        availability={state.days}
        subjects={state.subjects}
        studyLog={state.studyLog}
        activities={state.activities}
        passes={datedPasses(state.questions, gaps, extra).dated}
      />
    );
  }
  if (view === 'statistics') {
    return (
      <QuestionStats
        questions={state.questions}
        subjects={state.subjects}
        gaps={gaps}
        target={state.config.accuracy_target}
        days={state.days}
        profile={state.profile}
        studyLog={state.studyLog}
        extra={extra}
        subjectIds={subjectIds}
      />
    );
  }
  return (
    <>
      <ResumeCursorBar cursor={state.cursor} items={cycle.items} onAdvance={actions.advanceCursorBlock} />
      {practice.length > 0 && (
        <SubjectRanking
          rows={practice}
          reviews={gaps.length > 0}
          targetOf={(id) => state.subjects.find((s) => s.id === id)?.accuracy_target ?? state.config.accuracy_target}
        />
      )}
    </>
  );
}
