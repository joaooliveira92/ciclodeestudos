import { AvailabilityPanel } from './components/AvailabilityPanel';
import { CycleSummaryCard } from './components/CycleSummaryCard';
import { GeneratedCyclePanel } from './components/GeneratedCyclePanel';
import { SubjectEditorList } from './components/SubjectEditorList';
import { TopBar } from './components/TopBar';
import { buildCycle } from './domain/calc';
import { useStudyCycle } from './state/useStudyCycle';

export function App() {
  const { state, status, error, actions } = useStudyCycle();

  if (!state) {
    return (
      <p class={`p-10 text-center ${error ? 'text-danger' : 'text-fg-3'}`} role="status">
        {error ? `Não foi possível iniciar o banco de dados. ${error}` : 'Carregando...'}
      </p>
    );
  }

  const cycle = buildCycle(state.days, state.config, state.subjects);

  return (
    <>
      <TopBar status={status} onReset={actions.resetDefaults} />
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
            onAdd={actions.addSubject}
            onUpdate={actions.updateSubject}
            onMove={actions.moveSubject}
            onDelete={actions.deleteSubject}
          />
        </div>
        <aside class="min-w-0 lg:sticky lg:top-20 lg:col-span-5 lg:max-h-[calc(100vh-6rem)] lg:overflow-y-auto">
          <GeneratedCyclePanel items={cycle.items} totals={cycle.totals} minutes={cycle.minutes} config={state.config} />
        </aside>
      </main>
    </>
  );
}
