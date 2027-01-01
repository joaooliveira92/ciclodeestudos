import { useEffect, useLayoutEffect, useMemo } from 'preact/hooks';
import { AvailabilityPanel } from './components/AvailabilityPanel';
import { BlockedNotice } from './components/BlockedNotice';
import { CycleSummaryCard } from './components/CycleSummaryCard';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ErrorScreen } from './components/ErrorScreen';
import { GeneratedCyclePanel } from './components/GeneratedCyclePanel';
import { PageSkeleton } from './components/PageSkeleton';
import { SectionTabs } from './components/MainNav';
import { SubjectEditorList } from './components/SubjectEditorList';
import { TimerBar } from './components/TimerBar';
import { Catalog } from './state/catalog';
import { SubjectColors } from './components/SubjectMark';
import { TopBar } from './components/TopBar';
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
import { useStudyCycle } from './state/useStudyCycle';
import { useView, type View } from './state/useView';
import { ExecutionViews, preloadView, QuestionControl, Today } from './views';
import { useToday } from './state/useToday';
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
      registro: 'Controle de onde parei',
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
      registro: 'Where I stopped',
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
    document.title = `${PAGE_TITLES[view]} · OCE`;
  }, [view]);

  const computed = useMemo(
    () => state && buildCycle(state.days, state.config, state.subjects),
    [state?.days, state?.config, state?.subjects],
  );

  // Kept apart from the cycle: a change of hours must not walk the whole ledger again.
  const today = useToday();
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
        {/* On two columns the Ciclo Pré result reaches the top bar, the window's edge and the timer bar,
            so its left column takes the padding and stays in line with the top bar. */}
        {view !== 'ciclo' ? (
          <main class="shell space-y-6 py-6 sm:py-10">
            <h1 class="sr-only">{PAGE_TITLES[view]}</h1>
            <SectionTabs current={view} />
            {view === 'hoje' ? (
              <Today state={state} questions={questions} items={cycle.items} onSetRound={actions.setQuestionRound} onExport={actions.exportData} />
            ) : view === 'questoes' ? (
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
          <main class="shell grid gap-6 py-6 sm:py-10 lg:max-w-none lg:grid-cols-12 lg:items-start lg:py-0 lg:pr-0 lg:pl-[max(1.5rem,calc((100%-80rem)/2+1.5rem))]">
            <h1 class="sr-only">{PAGE_TITLES[view]}</h1>
            <div class="min-w-0 space-y-6 lg:col-span-7 lg:py-10">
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
                registered={cycle.items.length}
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
            </div>
            <aside id="generated" class="min-w-0 scroll-mt-20 lg:col-span-5 lg:flex lg:min-h-[calc(100dvh-3.5rem-1px-var(--timer-h,0px))] lg:flex-col lg:self-stretch pinned:sticky pinned:top-[calc(3.5rem+1px)] pinned:h-[calc(100dvh-3.5rem-1px-var(--timer-h,0px))] pinned:self-start">
              <GeneratedCyclePanel
                items={cycle.items}
                totals={cycle.totals}
                minutes={cycle.minutes}
                config={state.config}
                practice={practice}
                onEmphasis={(id, emphasis) => actions.updateSubject(id, { emphasis })}
                onMove={(id, over) => actions.moveSubject(id, state.subjects.findIndex((s) => s.id === over))}
              />
            </aside>
          </main>
        )}
      </ErrorBoundary>
      <TimerBar
        cursor={state.cursor}
        items={cycle.items}
        suggested={view === 'hoje' ? nextStudy(cycle.items, state.cursor)?.item.subject.id : undefined}
      />
    </Catalog.Provider>
    </SubjectColors.Provider>
    </AccuracyTarget.Provider>
  );
}
