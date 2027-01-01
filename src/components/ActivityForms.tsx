import { Clock, Play, Trash2 } from 'lucide-preact';
import { useContext, useState } from 'preact/hooks';
import { useThumb } from '../state/useThumb';
import { MAX_ACTIVITY_MINUTES, MAX_NOTES_LENGTH, type Activity, type ActivityInput, type CursorPatch, type QuestionType, type StudyCursor } from '../db/types';
import { isActive, type CycleItem } from '../domain/calc';
import { commitCounter, commitPages, commitQuestions } from '../domain/parse';
import { cursorAfterSession } from '../domain/progress';
import { nextStudy } from '../domain/today';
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
import { common } from '../i18n/common';
import { messages } from '../i18n/locale';

const msg = messages(
  {
    startTime: 'Informe o horário de início.',
    minutes: (max: number) => `Informe o tempo em minutos, de 1 a ${max}.`,
    future: 'A atividade não pode estar no futuro.',
    start: 'Início',
    focus: 'Tempo de foco (min)',
    focusNote: 'Desconte pausas e distrações: registre só o tempo de estudo de qualidade.',
    registered: 'Atividade registrada',
    updateResume: 'Atualizar “Onde continuar”',
    resumeFromHere: 'Continuar o ciclo a partir desta disciplina',
    activities: 'Atividades',
    mode: 'Modo',
    manual: 'Manual',
    timer: 'Cronômetro',
    busy: 'Há uma sessão no cronômetro, na barra no rodapé. Salve ou descarte antes de iniciar outra.',
    howTimer: 'O tempo é contado na barra no rodapé. Pause nas interrupções e salve ao terminar.',
    register: 'Registrar',
    startTimer: 'Iniciar cronômetro',
    notFound: 'Atividade não encontrada',
    see: 'Ver atividades',
    maybeDeleted: 'Ela pode ter sido excluída.',
    saved: 'Atividade salva',
    timed: 'Cronometrada',
    editTitle: 'Editar atividade',
  },
  {
    startTime: 'Enter the start time.',
    minutes: (max: number) => `Enter the time in minutes, from 1 to ${max}.`,
    future: 'The activity can’t be in the future.',
    start: 'Start',
    focus: 'Focus time (min)',
    focusNote: 'Leave out breaks and distractions: log only quality study time.',
    registered: 'Activity logged',
    updateResume: 'Update “Where to continue”',
    resumeFromHere: 'Continue the cycle from this subject',
    activities: 'Activities',
    mode: 'Mode',
    manual: 'Manual',
    timer: 'Timer',
    busy: 'There is a session on the timer, in the bar at the bottom. Save or discard it before starting another.',
    howTimer: 'Time is counted in the bar at the bottom. Pause for interruptions and save when you finish.',
    register: 'Log',
    startTimer: 'Start timer',
    notFound: 'Activity not found',
    see: 'See activities',
    maybeDeleted: 'It may have been deleted.',
    saved: 'Activity saved',
    timed: 'Timed',
    editTitle: 'Edit activity',
  },
);

type Choice = [subjectId: number | null, topicId: number | null];

interface Draft {
  date: string | null;
  time: string;
  minutes: string;
  choice: Choice;
  notes: string;
  total: string;
  correct: string;
  type: QuestionType | '';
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
      ? common.chooseSubjectError
      : !draft.time && !timeless
        ? msg.startTime
        : seconds === undefined && (!spent || spent > MAX_ACTIVITY_MINUTES)
          ? msg.minutes(MAX_ACTIVITY_MINUTES)
          : (draft.date ?? today) > today
            ? msg.future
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
      questionType: draft.type || null,
      pages: read.pages,
    };
  };

  return { draft, set, error, today, input };
}

function Fields({ draft, set, today }: ReturnType<typeof useDraft>) {
  return (
    <>
      <div class="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Field label={common.date}>
          <DatePicker label={common.date} icon={false} value={draft.date ?? today} clearable={false} onChange={(date) => set({ date })} />
        </Field>
        <Field label={msg.start}>
          <input class="field num w-full" type="time" value={draft.time} onInput={(e) => set({ time: e.currentTarget.value })} />
        </Field>
        <Field label={msg.focus} class="col-span-2 sm:col-span-1">
          <input class="field num w-full text-right" inputMode="numeric" autocomplete="off" value={draft.minutes} onInput={(e) => set({ minutes: e.currentTarget.value })} />
        </Field>
      </div>
      <p class="text-xs text-fg-2">{msg.focusNote}</p>
      <QuestionFields total={draft.total} correct={draft.correct} type={draft.type} onChange={set} />
      <PagesField value={draft.pages} onChange={(pages) => set({ pages })} />
      <label class="block">
        <span class="mb-1 block text-xs text-fg-2">{common.notesOptional}</span>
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

interface NewProps {
  cursor: StudyCursor;
  items: CycleItem[];
  onAdd: (input: ActivityInput) => Promise<boolean>;
  onAdvance: (patch: CursorPatch) => void;
}

export function ActivityNew({ cursor, items, onAdd, onAdvance }: NewProps) {
  const form = useDraft({ date: null, time: '', minutes: '', choice: [null, null], notes: '', total: '', correct: '', type: '', pages: '' });
  const [mode, setMode] = useState<'manual' | 'timer'>('manual');
  const modes = useThumb<HTMLDivElement>();
  const [busy, setBusy] = useState(false);
  const [timerError, setTimerError] = useState('');
  // As when a timed session is saved: null until the box is touched, and then only the block the cycle
  // asks for moves it.
  const [resumeChoice, setResumeChoice] = useState<boolean | null>(null);
  const subjectId = form.draft.choice[0];
  const isBlock = nextStudy(items, cursor)?.item.subject.id === subjectId;
  const resume = resumeChoice ?? isBlock;
  const session = useSession();
  const { subjects } = useContext(Catalog);

  const submit = async (e: Event) => {
    e.preventDefault();
    if (mode === 'timer') {
      const [subjectId, topicId] = form.draft.choice;
      if (!subjects.some((s) => s.id === subjectId)) return setTimerError(common.chooseSubjectError);
      setTimerError('');
      return startSession(subjectId!, topicId);
    }
    const input = form.input();
    if (!input) return;
    setBusy(true);
    const ok = await onAdd({ ...input, mode: 'manual' });
    setBusy(false);
    if (!ok) return;
    toast({ title: msg.registered });
    if (resume) {
      const ids = items.map((i) => i.subject.id);
      onAdvance(cursorAfterSession(cursor, ids, input.subjectId, Math.max(1, Math.round(input.seconds / 60)), input.date));
    }
    location.hash = 'atividades';
  };

  return (
    <section class="panel mx-auto max-w-2xl" aria-labelledby="new-title">
      <PanelHeader id="new-title" eyebrow={msg.activities} title={common.registerActivity}>
        <div ref={modes.ref} class="thumbed flex gap-1" role="group" aria-label={msg.mode}>
          {(
            [
              ['manual', msg.manual],
              ['timer', msg.timer],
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
        <SubjectTopicFields
          subjectId={form.draft.choice[0]}
          topicId={form.draft.choice[1]}
          onChange={(s, t) => {
            if (s !== subjectId) setResumeChoice(null);
            form.set({ choice: [s, t] });
          }}
        />
        {mode === 'manual' ? (
          <>
            <Fields {...form} />
            <label class="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={resume} onChange={(e) => setResumeChoice(e.currentTarget.checked)} />
              {isBlock ? msg.updateResume : msg.resumeFromHere}
            </label>
            <Problem error={form.error} />
          </>
        ) : (
          <>
            <p class="text-xs text-fg-2">
              {session
                ? msg.busy
                : msg.howTimer}
            </p>
            <Problem error={timerError} />
          </>
        )}
        <div class="flex justify-end gap-2">
          <a class="btn" href="#atividades">
            {common.cancel}
          </a>
          {mode === 'manual' ? (
            <button type="submit" class="btn-primary" disabled={busy}>
              {msg.register}
            </button>
          ) : (
            <button type="submit" class="btn-primary gap-1.5" disabled={session !== null}>
              <Play size={14} aria-hidden="true" />
              {msg.startTimer}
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
        <EmptyState icon={Clock} title={msg.notFound} action={<a class="btn-primary" href="#atividades">{msg.see}</a>}>
          {msg.maybeDeleted}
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
    type: activity.question_type ?? '',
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
    toast({ title: msg.saved });
    location.hash = 'atividades';
  };

  return (
    <section class="panel mx-auto max-w-2xl" aria-labelledby="edit-title">
      <PanelHeader id="edit-title" eyebrow={activity.mode === 'timer' ? msg.timed : msg.manual} title={msg.editTitle} />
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
            {common.delete}
          </button>
          <div class="flex gap-2">
            <a class="btn" href="#atividades">
              {common.cancel}
            </a>
            <button type="submit" class="btn-primary" disabled={busy}>
              {common.save}
            </button>
          </div>
        </div>
      </form>
    </section>
  );
}
