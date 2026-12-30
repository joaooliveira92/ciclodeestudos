import { AvailabilityPanel } from './components/AvailabilityPanel';
import { CheckpointControlList } from './components/CheckpointControlList';
import { CycleSummaryCard } from './components/CycleSummaryCard';
import { GeneratedCyclePanel } from './components/GeneratedCyclePanel';
import { QuestionControl } from './components/QuestionControl';
import { ResumeCursorBar } from './components/ResumeCursorBar';
import { QuestionStats } from './components/QuestionStats';
import { StudentProfileCard } from './components/StudentProfileCard';
import { SubjectEditorList } from './components/SubjectEditorList';
import { SubjectProgressTable } from './components/SubjectProgressTable';
import { TopBar } from './components/TopBar';
import { buildCycle } from './domain/calc';
import { emptyProgress } from './domain/progress';
import { useStudyCycle } from './state/useStudyCycle';
import { useView } from './state/useView';

export function App() {
  const { state, status, error, actions } = useStudyCycle();
  const { view, subjectId } = useView();

  if (!state) {
    return (
      <p class={`p-10 text-center ${error ? 'text-danger' : 'text-fg-3'}`} role="status">
        {error ? `Não foi possível iniciar o banco de dados. ${error}` : 'Carregando...'}
      </p>
    );
  }

  const cycle = buildCycle(state.days, state.config, state.subjects);

  const progressOf = (id: number) => state.progress.find((p) => p.subject_id === id) ?? emptyProgress(id);
  const progressList = { items: cycle.items, progressOf, onChange: actions.updateSubjectProgress };

  return (
    <>
      <TopBar view={view} status={status} onReset={actions.resetDefaults} />
      {view !== 'ciclo' ? (
        <main class={`mx-auto space-y-6 px-4 py-10 sm:px-6 ${view === 'questoes' ? 'max-w-[90rem]' : view === 'estatisticas' ? 'max-w-6xl' : 'max-w-4xl'}`}>
          {view === 'perfil' && (
            <StudentProfileCard profile={state.profile} weekly={cycle.weekly} onChange={actions.updateProfile} />
          )}
          {view === 'registro' && <CheckpointControlList {...progressList} />}
          {view === 'questoes' && (
            <QuestionControl
              questions={state.questions}
              subjects={state.subjects}
              subjectId={subjectId}
              onAdd={actions.addQuestionTopic}
              onUpdate={actions.updateQuestionTopic}
              onSetRound={actions.setQuestionRound}
              onDelete={actions.deleteQuestionTopic}
            />
          )}
          {view === 'estatisticas' && <QuestionStats questions={state.questions} subjects={state.subjects} />}
          {view === 'execucao' && (
            <>
              <ResumeCursorBar
                cursor={state.cursor}
                items={cycle.items}
                onChange={actions.updateCursor}
                onAdvance={actions.advanceCursorBlock}
              />
              <SubjectProgressTable {...progressList} />
            </>
          )}
        </main>
      ) : (
        <main class="mx-auto grid max-w-6xl gap-6 px-4 py-10 sm:px-6 lg:grid-cols-12 lg:items-start">
          <div class="min-w-0 space-y-6 lg:col-span-7">
            <AvailabilityPanel days={state.days} onChange={actions.updateDay} />
            <CycleSummaryCard
              config={state.config}
              weekly={cycle.weekly}
              hours={cycle.hours}
              minutes={cycle.minutes}
              base={cycle.base}
              onTargetChange={actions.setTargetCount}
            />
            <SubjectEditorList
              subjects={state.subjects}
              modules={state.modules}
              target={state.config.target_subject_count}
              withProgress={new Set(state.progress.map((p) => p.subject_id))}
              onAdd={actions.addSubject}
              onUpdate={actions.updateSubject}
              onMove={actions.moveSubject}
              onDelete={actions.deleteSubject}
              onAddModule={actions.addModule}
              onRenameModule={actions.renameModule}
              onDeleteModule={actions.deleteModule}
              onSetEmphases={actions.setEmphases}
              onTargetChange={actions.setTargetCount}
            />
          </div>
          <aside class="min-w-0 lg:sticky lg:top-20 lg:col-span-5 lg:max-h-[calc(100vh-6rem)] lg:overflow-y-auto">
            <GeneratedCyclePanel
              items={cycle.items}
              totals={cycle.totals}
              minutes={cycle.minutes}
              config={state.config}
              questions={state.questions}
            />
          </aside>
        </main>
      )}
    </>
  );
}
