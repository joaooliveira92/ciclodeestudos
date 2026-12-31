import { Clock, Play, Trash2 } from 'lucide-preact';
import { useContext, useState } from 'preact/hooks';
import { useThumb } from '../state/useThumb';
import { MAX_ACTIVITY_MINUTES, MAX_NOTES_LENGTH, type Activity, type ActivityInput } from '../db/types';
import { isActive } from '../domain/calc';
import { commitCounter, commitPages, commitQuestions } from '../domain/parse';
import { Catalog } from '../state/catalog';
import { startSession, useSession } from '../state/timer';
import { toast } from '../state/toast';
import { useToday } from '../state/useToday';
import { DatePicker } from './DatePicker';
import { EmptyState } from './EmptyState';
import { Field } from './Field';
import { PagesField } from './PagesField';
import { PanelHeader } from './PanelHeader';
import { QuestionFields } from './QuestionFields';
import { SubjectTopicFields } from './SubjectTopicFields';

type Choice = [subjectId: number | null, topicId: number | null];

interface Draft {
  date: string | null;
  time: string;
  minutes: string;
  choice: Choice;
  notes: string;
  total: string;
  correct: string;
  pages: string;
}

/** What a manual entry and an edit share: the draft, checked and turned into what is stored. */
function useDraft(initial: Draft) {
  const { subjects } = useContext(Catalog);
  const today = useToday();
  const [draft, setDraft] = useState(initial);
  const [error, setError] = useState('');
  const set = (patch: Partial<Draft>) => setDraft((d) => ({ ...d, ...patch }));

  /** `seconds` replaces the typed minutes; `timeless` lets an old activity stay without a start. */
  const input = (seconds?: number, timeless = false): Omit<ActivityInput, 'mode' | 'pause'> | null => {
    const [subjectId, topicId] = draft.choice;
    const spent = commitCounter(draft.minutes);
    const results = commitQuestions(draft.total, draft.correct);
    const read = commitPages(draft.pages);
    const why = !subjects.some((s) => s.id === subjectId && isActive(s))
      ? 'Escolha a disciplina.'
      : !draft.time && !timeless
        ? 'Informe o horário de início.'
        : seconds === undefined && (!spent || spent > MAX_ACTIVITY_MINUTES)
          ? `Informe o tempo em minutos, de 1 a ${MAX_ACTIVITY_MINUTES}.`
          : (draft.date ?? today) > today
            ? 'A atividade não pode estar no futuro.'
            : 'error' in results
              ? results.error
              : 'error' in read
                ? read.error
                : '';
    setError(why);
    if (why || 'error' in results || 'error' in read) return null;
    return {
      date: draft.date ?? today,
      startTime: draft.time || null,
      subjectId: subjectId!,
      topicId,
      seconds: seconds ?? spent! * 60,
      notes: draft.notes.trim(),
      questions: results.questions,
      pages: read.pages,
    };
  };

  return { draft, set, error, today, input };
}

function Fields({ draft, set, today }: ReturnType<typeof useDraft>) {
  return (
    <>
      <div class="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Field label="Data">
          <DatePicker label="Data" icon={false} value={draft.date ?? today} clearable={false} onChange={(date) => set({ date })} />
        </Field>
        <Field label="Início">
          <input class="field num w-full" type="time" value={draft.time} onInput={(e) => set({ time: e.currentTarget.value })} />
        </Field>
        <Field label="Tempo de foco (min)" class="col-span-2 sm:col-span-1">
          <input class="field num w-full text-right" inputMode="numeric" autocomplete="off" value={draft.minutes} onInput={(e) => set({ minutes: e.currentTarget.value })} />
        </Field>
      </div>
      <p class="text-xs text-fg-2">Desconte pausas e distrações: registre só o tempo de estudo de qualidade.</p>
      <QuestionFields total={draft.total} correct={draft.correct} onChange={set} />
      <PagesField value={draft.pages} onChange={(pages) => set({ pages })} />
      <label class="block">
        <span class="mb-1 block text-xs text-fg-2">Anotações (opcional)</span>
        <textarea class="field h-24 w-full py-2" maxLength={MAX_NOTES_LENGTH} value={draft.notes} onInput={(e) => set({ notes: e.currentTarget.value })} />
      </label>
    </>
  );
}

const Problem = ({ error }: { error: string }) =>
  error ? (
    <p class="text-xs text-danger" role="alert">
      {error}
    </p>
  ) : null;

export function ActivityNew({ onAdd }: { onAdd: (input: ActivityInput) => Promise<boolean> }) {
  const form = useDraft({ date: null, time: '', minutes: '', choice: [null, null], notes: '', total: '', correct: '', pages: '' });
  const [mode, setMode] = useState<'manual' | 'timer'>('manual');
  const modes = useThumb<HTMLDivElement>();
  const [busy, setBusy] = useState(false);
  const [timerError, setTimerError] = useState('');
  const session = useSession();
  const { subjects } = useContext(Catalog);

  const submit = async (e: Event) => {
    e.preventDefault();
    if (mode === 'timer') {
      const [subjectId, topicId] = form.draft.choice;
      if (!subjects.some((s) => s.id === subjectId)) return setTimerError('Escolha a disciplina.');
      setTimerError('');
      return startSession(subjectId!, topicId);
    }
    const input = form.input();
    if (!input) return;
    setBusy(true);
    const ok = await onAdd({ ...input, mode: 'manual' });
    setBusy(false);
    if (!ok) return;
    toast({ title: 'Atividade registrada' });
    location.hash = 'atividades';
  };

  return (
    <section class="panel mx-auto max-w-2xl" aria-labelledby="new-title">
      <PanelHeader id="new-title" eyebrow="Atividades" title="Registrar atividade">
        <div ref={modes.ref} class="thumbed flex gap-1" role="group" aria-label="Modo">
          {(
            [
              ['manual', 'Manual'],
              ['timer', 'Cronômetro'],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              class={`btn ${mode === value ? 'border-transparent! text-fg!' : ''}`}
              aria-pressed={mode === value}
              data-thumb={mode === value || undefined}
              onClick={() => setMode(value)}
            >
              {label}
            </button>
          ))}
        </div>
      </PanelHeader>
      <form class="space-y-3 p-5" onSubmit={submit} noValidate>
        <SubjectTopicFields subjectId={form.draft.choice[0]} topicId={form.draft.choice[1]} onChange={(s, t) => form.set({ choice: [s, t] })} />
        {mode === 'manual' ? (
          <>
            <Fields {...form} />
            <Problem error={form.error} />
          </>
        ) : (
          <>
            <p class="text-xs text-fg-2">
              {session
                ? 'Há uma sessão no cronômetro, na barra no rodapé. Salve ou descarte antes de iniciar outra.'
                : 'O tempo é contado na barra no rodapé. Pause nas interrupções e salve ao terminar.'}
            </p>
            <Problem error={timerError} />
          </>
        )}
        <div class="flex justify-end gap-2">
          <a class="btn" href="#atividades">
            Cancelar
          </a>
          {mode === 'manual' ? (
            <button type="submit" class="btn-primary" disabled={busy}>
              Registrar
            </button>
          ) : (
            <button type="submit" class="btn-primary gap-1.5" disabled={session !== null}>
              <Play size={14} aria-hidden="true" />
              Iniciar cronômetro
            </button>
          )}
        </div>
      </form>
    </section>
  );
}

interface EditProps {
  activity: Activity | undefined;
  onSave: (id: number, input: Omit<ActivityInput, 'mode' | 'pause'>) => Promise<boolean>;
  onDelete: (id: number) => void;
}

export function ActivityEdit({ activity, ...props }: EditProps) {
  if (!activity) {
    return (
      <div class="panel">
        <EmptyState icon={Clock} title="Atividade não encontrada" action={<a class="btn-primary" href="#atividades">Ver atividades</a>}>
          Ela pode ter sido excluída.
        </EmptyState>
      </div>
    );
  }
  return <EditForm activity={activity} {...props} />;
}

function EditForm({ activity, onSave, onDelete }: EditProps & { activity: Activity }) {
  const initialMinutes = String(activity.minutes);
  const form = useDraft({
    date: activity.date,
    time: activity.start_time ?? '',
    minutes: initialMinutes,
    choice: [activity.subject_id, activity.topic_id],
    notes: activity.notes,
    total: String(activity.questions_total ?? ''),
    correct: String(activity.questions_correct ?? ''),
    pages: String(activity.pages_read ?? ''),
  });
  const [busy, setBusy] = useState(false);

  const submit = async (e: Event) => {
    e.preventDefault();
    // Left alone, the time keeps the seconds the timer measured.
    const kept = form.draft.minutes === initialMinutes ? activity.duration_seconds : undefined;
    const input = form.input(kept, activity.start_time === null);
    if (!input) return;
    setBusy(true);
    const ok = await onSave(activity.id, input);
    setBusy(false);
    if (!ok) return;
    toast({ title: 'Atividade salva' });
    location.hash = 'atividades';
  };

  return (
    <section class="panel mx-auto max-w-2xl" aria-labelledby="edit-title">
      <PanelHeader id="edit-title" eyebrow={activity.mode === 'timer' ? 'Cronometrada' : 'Manual'} title="Editar atividade" />
      <form class="space-y-3 p-5" onSubmit={submit} noValidate>
        <SubjectTopicFields
          editable
          subjectId={form.draft.choice[0]}
          topicId={form.draft.choice[1]}
          onChange={(s, t) => form.set({ choice: [s, t] })}
        />
        <Fields {...form} />
        <Problem error={form.error} />
        <div class="flex flex-wrap justify-between gap-2">
          <button
            type="button"
            class="btn text-danger!"
            onClick={() => {
              onDelete(activity.id);
              location.hash = 'atividades';
            }}
          >
            <Trash2 size={14} aria-hidden="true" />
            Excluir
          </button>
          <div class="flex gap-2">
            <a class="btn" href="#atividades">
              Cancelar
            </a>
            <button type="submit" class="btn-primary" disabled={busy}>
              Salvar
            </button>
          </div>
        </div>
      </form>
    </section>
  );
}
