import { useEffect, useLayoutEffect, useMemo, useState } from 'preact/hooks';
import { AvailabilityPanel } from './components/AvailabilityPanel';
import { BlockedNotice } from './components/BlockedNotice';
import { CycleSummaryCard } from './components/CycleSummaryCard';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ErrorScreen } from './components/ErrorScreen';
import { GeneratedCyclePanel } from './components/GeneratedCyclePanel';
import { PageSkeleton } from './components/PageSkeleton';
import { SectionTabs } from './components/MainNav';
import { SidePanelLayout } from './components/SidePanelLayout';
import { SubjectEditorList } from './components/SubjectEditorList';
import { TimerBar } from './components/TimerBar';
import { Catalog } from './state/catalog';
import { SubjectColors } from './components/SubjectMark';
import { TopBar } from './components/TopBar';
import { Welcome } from './components/Welcome';
import { hasHistory } from './domain/backup';
import { buildCycle, isActive } from './domain/calc';
import { mockResults } from './domain/mock';
import { sessionResults, withSessions } from './domain/practice';
import { bySubject } from './domain/stats';
import { colorSlots } from './domain/subjectColor';
import { nextStudy } from './domain/today';
import { warmAll } from './lazy';
import { keepForOffline } from './offline';
import { useAutoBackup } from './state/autoBackup';
import { AccuracyTarget } from './state/target';
import { useRampUp } from './state/useRampUp';
import { useStudyCycle } from './state/useStudyCycle';
import { useView, type View } from './state/useView';
import { ExecutionViews, preloadView, QuestionControl, Today } from './views';
import { useToday } from './state/useToday';
import { setPageTitle } from './state/title';
import { messages } from './i18n/locale';

const msg = messages(
  {
    titles: {
      hoje: 'Hoje',
      ciclo: 'Ciclo Pré',
      questoes: 'Controle de Questões',
      execucao: 'Retomada e avanço',
      atividades: 'Atividades',
      historico: 'Histórico de atividades',
      'nova-atividade': 'Registrar atividade',
      atividade: 'Editar atividade',
      acompanhamento: 'Acompanhamento',
      anual: 'Visão anual',
      estatisticas: 'Estatísticas',
      simulados: 'Simulados',
    },
    dbFailed: 'Não foi possível iniciar o banco de dados',
    seeCycle: 'Ver seu ciclo ↓',
  },
  {
    titles: {
      hoje: 'Today',
      ciclo: 'Study Cycle',
      questoes: 'Question Tracker',
      execucao: 'Resume and progress',
      atividades: 'Activities',
      historico: 'Activity history',
      'nova-atividade': 'Log activity',
      atividade: 'Edit activity',
      acompanhamento: 'Tracking',
      anual: 'Year view',
      estatisticas: 'Statistics',
      simulados: 'Mock exams',
    },
    dbFailed: 'Could not start the database',
    seeCycle: 'See your cycle ↓',
  },
);

const PAGE_TITLES: Record<View, string> = msg.titles;

export function App() {
  const { state, blocked, status, error, actions } = useStudyCycle();
  const { view, subjectId, activityId } = useView();
  useAutoBackup(state, actions.exportData);
  // On "Hoje" the timer bar waits to be asked for, and leaving the page puts it away.
  const [choosing, setChoosing] = useState(false);
  if (choosing && view !== 'hoje') setChoosing(false);

  // Fetched alongside the database, so a deep link doesn't wait for one and then the other.
  useEffect(() => preloadView(view), [view]);

  // Once the first screen is up, the rest is fetched while the browser is idle.
  const ready = state !== null;
  useEffect(() => {
    if (!ready) return;
    const ahead = () => {
      warmAll();
      keepForOffline();
    };
    if (!window.requestIdleCallback) {
      const timer = setTimeout(ahead, 1000);
      return () => clearTimeout(timer);
    }
    const idle = requestIdleCallback(ahead, { timeout: 3000 });
    return () => cancelIdleCallback(idle);
  }, [ready]);

  // Someone with a cycle opens on what to do today; someone without one, on building it.
  // Before the first paint, so that the cycle doesn't show for an instant on the way there.
  useLayoutEffect(() => {
    if (!ready || location.hash || !state!.subjects.some(isActive)) return;
    history.replaceState(null, '', '#hoje');
    // `replaceState` says nothing, and `useView` reads the hash on this event.
    dispatchEvent(new HashChangeEvent('hashchange'));
  }, [ready]);

  useEffect(() => {
    setPageTitle(`${PAGE_TITLES[view]} · OCE`);
  }, [view]);

  const computed = useMemo(
    () => state && buildCycle(state.days, state.config, state.subjects),
    [state?.days, state?.config, state?.subjects],
  );

  // Kept apart from the cycle: a change of hours must not walk the whole ledger again.
  const today = useToday();
  useRampUp(state, today, actions.advanceRampUp);
  const sessions = useMemo(() => (state ? sessionResults(state.activities, state.questions) : []), [state?.activities, state?.questions]);
  // The ledger as the screens count it: each topic with what sessions added to it.
  const questions = useMemo(() => (state ? withSessions(state.questions, sessions) : []), [state?.questions, sessions]);
  // Every result from outside the ledger's passes.
  const extra = useMemo(() => [...sessions, ...mockResults(state?.mockExams ?? [])], [sessions, state?.mockExams]);
  const practice = useMemo(
    () => (state ? bySubject(state.subjects, questions, today, state.config.review_gaps, extra) : []),
    [state?.subjects, questions, extra, state?.config.review_gaps, today],
  );

  const colors = useMemo(() => colorSlots(state?.subjects ?? []), [state?.subjects]);

  if (blocked) return <BlockedNotice reason={blocked} />;

  if (!state) {
    if (error) return <ErrorScreen title={msg.dbFailed} error={new Error(error)} />;
    return <PageSkeleton />;
  }

  const cycle = computed!;

  return (
    <AccuracyTarget.Provider value={state.config.accuracy_target}>
    <SubjectColors.Provider value={colors}>
    <Catalog.Provider value={{ subjects: state.subjects, questions: state.questions, actions }}>
      <TopBar
        view={view}
        status={status}
        subjects={state.subjects}
        questions={state.questions}
        reviewGaps={state.config.review_gaps}
        onSetReviewGaps={actions.setReviewGaps}
        accuracyTarget={state.config.accuracy_target}
        onSetAccuracyTarget={actions.setAccuracyTarget}
        onReset={actions.resetDefaults}
        profile={state.profile}
        weekly={computed!.weekly}
        onUpdateProfile={actions.updateProfile}
        onExport={actions.exportData}
        onImport={actions.importData}
        onAddSubject={actions.addSubject}
        onUpdateSubject={actions.updateSubject}
        onAddTopic={actions.addQuestionTopic}
        onUpdateTopic={actions.updateQuestionTopic}
        onDeleteTopic={actions.deleteQuestionTopic}
      />
      {/* A page that breaks leaves the top bar working, and leaving it tries again. */}
      <ErrorBoundary resetKey={view}>
        {view === 'hoje' ? (
          <Today title={PAGE_TITLES.hoje} state={state} questions={questions} extra={extra} items={cycle.items} onSetRound={actions.setQuestionRound} onExport={actions.exportData} choosing={choosing} onChoosing={setChoosing} onCompleteOnboarding={actions.completeOnboarding} />
        ) : view !== 'ciclo' ? (
          <main class="shell space-y-6 py-6 sm:py-10">
            <h1 class="sr-only">{PAGE_TITLES[view]}</h1>
            <SectionTabs current={view} />
            {view === 'questoes' ? (
              <QuestionControl
                questions={questions}
                subjects={state.subjects}
                subjectId={subjectId}
                gaps={state.config.review_gaps}
                onAdd={actions.addQuestionTopic}
                onUpdate={actions.updateQuestionTopic}
                onSetRound={actions.setQuestionRound}
                onDelete={actions.deleteQuestionTopic}
              />
            ) : (
              <ExecutionViews
                view={view}
                subjectId={subjectId}
                activityId={activityId}
                state={{ ...state, questions }}
                extra={extra}
                cycle={cycle}
                actions={actions}
              />
            )}
          </main>
        ) : (
          <SidePanelLayout
            sideId="generated"
            side={
                <GeneratedCyclePanel
                  items={cycle.items}
                  totals={cycle.totals}
                  minutes={cycle.minutes}
                  config={state.config}
                  practice={practice}
                  onEmphasis={(id, emphasis) => actions.updateSubject(id, { emphasis })}
                  onMove={(id, over) => actions.moveSubject(id, state.subjects.findIndex((s) => s.id === over))}
                />
            }
          >
            <h1 class="sr-only">{PAGE_TITLES[view]}</h1>
            {!hasHistory(state) && <Welcome hasHours={cycle.weekly > 0} hasSubjects={cycle.items.length > 0} />}
            {cycle.items.length > 0 && (
              <button
                type="button"
                class="btn w-full justify-center lg:hidden"
                onClick={() => document.getElementById('generated')!.scrollIntoView({ block: 'start' })}
              >
                {msg.seeCycle}
              </button>
            )}
            <AvailabilityPanel days={state.days} onChange={actions.updateDay} />
            <CycleSummaryCard
              config={state.config}
              weekly={cycle.weekly}
              hours={cycle.hours}
              minutes={cycle.minutes}
              base={cycle.base}
              items={cycle.items}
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
              onModuleColor={actions.setModuleColor}
              onDeleteModule={actions.deleteModule}
              onSetEmphases={actions.setEmphases}
              onTargetChange={actions.setTargetCount}
            />
          </SidePanelLayout>
        )}
      </ErrorBoundary>
      <TimerBar
        cursor={state.cursor}
        items={cycle.items}
        suggested={nextStudy(cycle.items, state.cursor)?.item.subject.id}
        idleHidden={view === 'hoje' && !choosing}
        onStart={() => setChoosing(false)}
      />
    </Catalog.Provider>
    </SubjectColors.Provider>
    </AccuracyTarget.Provider>
  );
}
