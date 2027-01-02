import { useEffect, useLayoutEffect, useMemo, useState } from 'preact/hooks';
import { AvailabilityPanel } from './components/AvailabilityPanel';
import { BlockedNotice } from './components/BlockedNotice';
import { CycleSummaryCard } from './components/CycleSummaryCard';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ErrorScreen } from './components/ErrorScreen';
import { GeneratedCyclePanel } from './components/GeneratedCyclePanel';
import { PageSkeleton } from './components/PageSkeleton';
import { PhaseCard } from './components/PhaseCard';
import { SectionTabs } from './components/MainNav';
import { SidePanelLayout } from './components/SidePanelLayout';
import { SubjectManagerButton } from './components/SubjectManagerButton';
import { TimerBar } from './components/TimerBar';
import { Catalog } from './state/catalog';
import { SubjectColors } from './components/SubjectMark';
import { TopBar } from './components/TopBar';
import { Welcome } from './components/Welcome';
import { hasHistory } from './domain/backup';
import { buildCycle, isActive } from './domain/calc';
import { inSyllabusOrder } from './domain/curriculum';
import { mockResults } from './domain/mock';
import { nextOffer } from './domain/offer';
import { reviewSchedule } from './domain/phase';
import { planTarget } from './domain/plan';
import { studySplits } from './domain/split';
import { sessionResults, withSessions } from './domain/practice';
import { sprintSignals } from './domain/sprint';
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
import { CurriculumView, ExecutionViews, preloadView, QuestionControl, Today } from './views';
import { useToday } from './state/useToday';
import { setPageTitle } from './state/title';
import { locale, messages } from './i18n/locale';
import en from './locales/en-US/app';
import pt from './locales/pt-BR/app';

const msg = messages(en, pt);

const pageTitles = (): Record<View, string> => msg.titles;

export function App() {
  const { state, blocked, status, error, actions } = useStudyCycle();
  const { view, subjectId, subjectIds, topicId, activityId } = useView();
  useAutoBackup(state, actions.exportData);
  // The page the timer bar was asked for on; leaving it puts the bar away.
  const [choosingOn, setChoosingOn] = useState<View | null>(null);
  if (choosingOn !== null && choosingOn !== view) setChoosingOn(null);
  const choosing = choosingOn === view;
  const setChoosing = (open: boolean) => setChoosingOn(open ? view : null);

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
    history.replaceState(null, '', '#today');
    // `replaceState` says nothing, and `useView` reads the hash on this event.
    dispatchEvent(new HashChangeEvent('hashchange'));
  }, [ready]);

  useEffect(() => {
    setPageTitle(`${pageTitles()[view]} · OCE`);
  }, [view, locale]);

  const today = useToday();
  // Kept apart from the cycle: a change of hours must not walk the whole ledger again.
  const signals = useMemo(
    () => (state?.profile.study_phase === 'post' ? sprintSignals(state, today) : undefined),
    [state?.profile.study_phase, state?.subjects, state?.config, state?.progress, state?.questions, state?.activities, state?.mockExams, today],
  );
  const computed = useMemo(
    () => state && buildCycle(state.days, state.config, state.subjects, state.profile.plan_start, state.profile.study_phase, signals),
    [state?.days, state?.config, state?.subjects, state?.profile.plan_start, state?.profile.study_phase, signals],
  );
  // What the screens schedule reviews by; the stored intervals are only edited in the settings.
  const gaps = state ? reviewSchedule(state.profile.study_phase, state.config.review_gaps) : [];
  useRampUp(state, today, actions.advanceRampUp);
  const sessions = useMemo(() => (state ? sessionResults(state.activities, state.questions) : []), [state?.activities, state?.questions]);
  // The ledger as the screens count it: each topic with what sessions added to it.
  const questions = useMemo(() => (state ? inSyllabusOrder(withSessions(state.questions, sessions)) : []), [state?.questions, sessions]);
  const ledger = useMemo(() => inSyllabusOrder(state?.questions ?? []), [state?.questions]);
  // Every result from outside the ledger's passes.
  const extra = useMemo(() => [...sessions, ...mockResults(state?.mockExams ?? [])], [sessions, state?.mockExams]);
  const practice = useMemo(
    () => (state ? bySubject(state.subjects, questions, today, gaps, extra) : []),
    [state?.subjects, questions, extra, state?.profile.study_phase, state?.config.review_gaps, today],
  );

  const offer = useMemo(
    () => state && nextOffer(state, today),
    [state?.subjects, state?.profile, state?.days, state?.studyLog, today],
  );

  const splits = useMemo(
    () => (state ? studySplits(state, today, signals) : new Map()),
    [state?.subjects, state?.profile, state?.progress, state?.activities, state?.questions, state?.mockExams, state?.config, signals, today],
  );

  const colors = useMemo(() => colorSlots(state?.subjects ?? []), [state?.subjects]);

  if (blocked) return <BlockedNotice reason={blocked} />;

  if (!state) {
    if (error) return <ErrorScreen title={msg.dbFailed} error={new Error(error)} />;
    return <PageSkeleton />;
  }

  const cycle = computed!;
  const moveSubject = (id: number, over: number) => actions.moveSubject(id, state.subjects.findIndex((s) => s.id === over));
  // The configuration as the cycle reads it: a plan leaves the typed number of subjects aside.
  const config = { ...state.config, target_subject_count: planTarget(state.config, state.profile.plan_start) };

  return (
    <AccuracyTarget.Provider value={state.config.accuracy_target}>
    <SubjectColors.Provider value={colors}>
    <Catalog.Provider value={{ subjects: state.subjects, questions: ledger, catalog: state.catalog, actions }}>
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
        {view === 'today' ? (
          <Today title={pageTitles().today} state={state} questions={questions} extra={extra} items={cycle.items} onSetRound={actions.setQuestionRound} onExport={actions.exportData} choosing={choosing} onChoosing={setChoosing} onCompleteOnboarding={actions.completeOnboarding} splits={splits} offer={offer} onActivate={(ids) => ids.forEach((id) => void actions.activateSubject(id, false))} onSetPhase={actions.setStudyPhase} />
        ) : view !== 'cycle' && view !== 'length' ? (
          <main class="shell space-y-6 py-6 sm:py-10">
            <h1 class="sr-only">{pageTitles()[view]}</h1>
            <SectionTabs current={view} />
            {view === 'catalog' ? (
              <CurriculumView state={state} onEdit={actions.editCatalog} />
            ) : view === 'questions' ? (
              <QuestionControl
                questions={questions}
                subjects={state.subjects}
                subjectId={subjectId}
                gaps={gaps}
                onAdd={actions.addQuestionTopic}
                onUpdate={actions.updateQuestionTopic}
                onSetRound={actions.setQuestionRound}
                onDelete={actions.deleteQuestionTopic}
              />
            ) : (
              <ExecutionViews
                view={view}
                subjectId={subjectId}
                subjectIds={subjectIds}
                topicId={topicId}
                activityId={activityId}
                state={{ ...state, questions }}
                gaps={gaps}
                extra={extra}
                practice={practice}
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
                  base={cycle.base}
                  config={config}
                  days={state.days}
                  phase={state.profile.study_phase}
                  practice={practice}
                  onDayHours={actions.updateDay}
                  onEmphasis={(id, emphasis) => actions.updateSubject(id, { emphasis })}
                  onMove={moveSubject}
                  manage={
                    <SubjectManagerButton
                      // The ones that left it are listed only for their history.
                      subjects={state.subjects.filter((s) => s.in_cycle === 1)}
                      modules={state.modules}
                      target={config.target_subject_count}
                      planStart={state.profile.plan_start}
                      phase={state.profile.study_phase}
                      onSetPlan={actions.setPlan}
                      onActivate={actions.activateSubject}
                      onQueue={actions.queueSubject}
                      offer={offer}
                      splits={splits}
                      progress={state.progress}
                      onLessons={actions.setLessons}
                      items={cycle.items}
                      // Removing one of the catalog only takes it out of the cycle, so it asks nothing.
                      withProgress={new Set(state.progress.map((p) => p.subject_id).filter((id) => !state.catalog.links.some((l) => l.subject_id === id)))}
                      onAdd={actions.addSubject}
                      onUpdate={actions.updateSubject}
                      onDelete={actions.deleteSubject}
                      onMove={moveSubject}
                      onAddModule={actions.addModule}
                      onRenameModule={actions.renameModule}
                      onModuleColor={actions.setModuleColor}
                      onDeleteModule={actions.deleteModule}
                      onSetEmphases={actions.setEmphases}
                      onTargetChange={actions.setTargetCount}
                    />
                  }
                />
            }
          >
            <h1 class="sr-only">{pageTitles()[view]}</h1>
            <SectionTabs current={view} />
            {!hasHistory(state) && !(cycle.weekly > 0 && cycle.items.length > 0) && <Welcome hasHours={cycle.weekly > 0} hasSubjects={cycle.items.length > 0} />}
            <PhaseCard state={state} onSetPhase={actions.setStudyPhase} />
            {cycle.items.length > 0 && (
              <button
                type="button"
                class="btn w-full justify-center lg:hidden"
                onClick={() => document.getElementById('generated')!.scrollIntoView({ block: 'start' })}
              >
                {msg.seeCycle}
              </button>
            )}
            {view === 'cycle' ? (
              <AvailabilityPanel days={state.days} onChange={actions.updateDay} />
            ) : (
              <CycleSummaryCard
                config={config}
                planned={state.profile.plan_start !== null}
                weekly={cycle.weekly}
                minutes={cycle.minutes}
                base={cycle.base}
                items={cycle.items}
                onTargetChange={actions.setTargetCount}
                onSchedulingChange={actions.setScheduling}
              />
            )}
          </SidePanelLayout>
        )}
      </ErrorBoundary>
      <TimerBar
        view={view}
        cursor={state.cursor}
        items={cycle.items}
        suggested={nextStudy(cycle.items, state.cursor)?.item.subject.id}
        choosing={choosing}
        onChoosing={setChoosing}
      />
    </Catalog.Provider>
    </SubjectColors.Provider>
    </AccuracyTarget.Provider>
  );
}
