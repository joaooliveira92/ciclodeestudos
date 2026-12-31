import { Pause, Play, Save, Trash2 } from 'lucide-preact';
import { useContext, useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { MAX_ACTIVITY_SECONDS, MAX_NOTES_LENGTH } from '../db/types';
import { isActive } from '../domain/calc';
import { efficiency, formatClock, formatPauses } from '../domain/activity';
import { timeInSaoPaulo, todayInSaoPaulo } from '../domain/date';
import { commitPages, commitQuestions } from '../domain/parse';
import { formatAccuracy } from '../domain/questions';
import { lazy, loadFailed } from '../lazy';
import { Catalog } from '../state/catalog';
import { confirm } from '../state/confirm';
import { discardSession, elapsedSeconds, pauseSession, resumeSession, sessionPause, startSession, useSession, type Session } from '../state/timer';
import { toast } from '../state/toast';
import { PagesField } from './PagesField';
import { QuestionFields } from './QuestionFields';
import { SubjectMark } from './SubjectMark';
import { SubjectTopicFields } from './SubjectTopicFields';
import { common } from '../i18n/common';
import { messages } from '../i18n/locale';

const msg = messages(
  {
    timer: 'Cronômetro',
    start: 'Iniciar',
    studyTime: 'Tempo de estudo',
    paused: 'Pausado',
    pause: 'Pausar',
    discard: 'Descartar sessão',
    discardQuestion: 'Descartar sessão?',
    discardWarning: (time: string) => `O tempo marcado (${time}) não será registrado.`,
    discardButton: 'Descartar',
    resume: 'Retomar',
    tooShort: 'A sessão ainda não tem um segundo de estudo.',
    registered: 'Atividade registrada',
    finish: 'Como foi a sessão?',
    focus: 'Tempo de foco',
    pauses: 'Pausas',
    efficiency: 'Eficiência',
    notesPlaceholder: 'Reflexões, um breve resumo ou dicas para depois',
    saveActivity: 'Salvar atividade',
  },
  {
    timer: 'Timer',
    start: 'Start',
    studyTime: 'Study time',
    paused: 'Paused',
    pause: 'Pause',
    discard: 'Discard session',
    discardQuestion: 'Discard session?',
    discardWarning: (time: string) => `The time on the clock (${time}) will not be logged.`,
    discardButton: 'Discard',
    resume: 'Resume',
    tooShort: 'The session doesn’t have a second of study yet.',
    registered: 'Activity logged',
    finish: 'How was the session?',
    focus: 'Focus time',
    pauses: 'Pauses',
    efficiency: 'Efficiency',
    notesPlaceholder: 'Thoughts, a short summary or tips for later',
    saveActivity: 'Save activity',
  },
);

const Modal = lazy(() => import('./Modal').then((m) => m.Modal));

/** The study timer, at the foot of every page. */
export function TimerBar() {
  const { subjects, questions } = useContext(Catalog);
  const session = useSession();
  const [chosen, setChosen] = useState<[number | null, number | null]>([null, null]);
  const [saving, setSaving] = useState(false);
  const [, tick] = useState(0);
  const bar = useRef<HTMLElement>(null);
  const running = session !== null && session.since !== null;

  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => tick((n) => n + 1), 250);
    return () => clearInterval(timer);
  }, [running]);

  // The page keeps as much room below as the bar takes.
  useLayoutEffect(() => {
    const element = bar.current!;
    const measure = () => document.documentElement.style.setProperty('--timer-h', `${element.offsetHeight}px`);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => {
      observer.disconnect();
      document.documentElement.style.removeProperty('--timer-h');
    };
  }, []);

  const [subjectId, topicId] = chosen;
  const startable = subjects.some((s) => s.id === subjectId && isActive(s));
  const subject = subjects.find((s) => s.id === session?.subjectId);
  const topic = questions.find((t) => t.id === session?.topicId);

  return (
    <footer ref={bar} class="timer-bar border-t border-line-strong bg-panel" aria-label={msg.timer}>
      <div class="shell flex min-h-14 flex-wrap items-center gap-x-4 gap-y-2 py-2">
        {session === null ? (
          <>
            <SubjectTopicFields
              class="flex-1 sm:max-w-xl"
              captions={false}
              subjectId={subjectId}
              topicId={topicId}
              onChange={(s, t) => setChosen([s, t])}
            />
            <button type="button" class="btn-primary ml-auto gap-1.5" disabled={!startable} data-cmd="timer" onClick={() => startSession(subjectId!, topicId)}>
              <Play size={14} aria-hidden="true" />
              <span class="max-sm:sr-only">{msg.start}</span>
            </button>
          </>
        ) : (
          <>
            <span class={`size-2 rounded-full ${running ? 'live-dot bg-ok' : 'bg-warn'}`} aria-hidden="true" />
            <p class="num rise-in text-lg font-semibold" role="timer" aria-label={msg.studyTime}>
              {formatClock(elapsedSeconds(session))}
            </p>
            <p class="rise-in min-w-0 flex-1 truncate" style={{ '--i': 1 }}>
              <SubjectMark id={session.subjectId} class="mr-2" />
              <span class="font-medium">{subject?.name || common.noSubject}</span>
              {topic && <span class="ml-2 text-xs text-fg-2">{topic.topic}</span>}
              {!running && <span class="ml-2 text-xs text-warn">{msg.paused}</span>}
            </p>
            <div key={String(running)} class="rise-in ml-auto flex gap-2">
              {running ? (
                <button type="button" class="btn" data-cmd="timer" onClick={pauseSession}>
                  <Pause size={14} aria-hidden="true" />
                  {msg.pause}
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    class="btn w-8 px-0!"
                    aria-label={msg.discard}
                    data-cmd="timer-discard"
                    onClick={() =>
                      void confirm({
                        title: msg.discardQuestion,
                        description: msg.discardWarning(formatClock(elapsedSeconds(session))),
                        confirmLabel: msg.discardButton,
                      }).then((yes) => yes && discardSession())
                    }
                  >
                    <Trash2 size={14} aria-hidden="true" />
                  </button>
                  <button type="button" class="btn" data-cmd="timer" onClick={resumeSession}>
                    <Play size={14} aria-hidden="true" />
                    {msg.resume}
                  </button>
                  <button type="button" class="btn-primary gap-1.5" data-cmd="timer-save" onClick={() => Modal.need().then(() => setSaving(true), loadFailed)}>
                    <Save size={14} aria-hidden="true" />
                    {common.save}
                  </button>
                </>
              )}
            </div>
          </>
        )}
      </div>
      {saving && session && <FinishDialog session={session} onClose={() => setSaving(false)} />}
    </footer>
  );
}

/** Asks how the session went before it is stored. */
function FinishDialog({ session, onClose }: { session: Session; onClose: () => void }) {
  const { subjects, actions } = useContext(Catalog);
  // The subject may have been deleted while the timer ran, so it can still be changed here.
  const [chosen, setChosen] = useState<[number | null, number | null]>([session.subjectId, session.topicId]);
  const [notes, setNotes] = useState('');
  const [counts, setCounts] = useState({ total: '', correct: '' });
  const [pages, setPages] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const seconds = Math.min(MAX_ACTIVITY_SECONDS, elapsedSeconds(session));
  const pause = sessionPause(session);

  const submit = async (e: Event) => {
    e.preventDefault();
    const [subjectId, topicId] = chosen;
    if (!subjects.some((s) => s.id === subjectId)) return setError(common.chooseSubjectError);
    if (seconds < 1) return setError(msg.tooShort);
    const results = commitQuestions(counts.total, counts.correct);
    if ('error' in results) return setError(results.error);
    const read = commitPages(pages);
    if ('error' in read) return setError(read.error);
    setBusy(true);
    const started = new Date(session.startedAt);
    const ok = await actions.addActivity({
      date: todayInSaoPaulo(started),
      startTime: timeInSaoPaulo(started),
      subjectId: subjectId!,
      topicId,
      seconds,
      mode: 'timer',
      notes: notes.trim(),
      pause,
      questions: results.questions,
      pages: read.pages,
    });
    setBusy(false);
    if (!ok) return;
    discardSession();
    onClose();
    toast({ title: msg.registered });
  };

  return (
    <Modal open onClose={onClose} title={msg.finish}>
      <form class="mt-4 space-y-3" onSubmit={submit} noValidate>
        <dl class="grid grid-cols-3 gap-2" data-session>
          {(
            [
              [msg.focus, formatClock(seconds)],
              [msg.pauses, formatPauses(pause?.count ?? null, pause?.seconds ?? null)],
              [msg.efficiency, formatAccuracy(efficiency(seconds, pause?.seconds ?? null))],
            ] as const
          ).map(([label, value]) => (
            <div key={label} class="rounded-md border border-line px-3 py-2">
              <dt class="text-xs text-fg-2">{label}</dt>
              <dd class="num mt-0.5 font-semibold">{value}</dd>
            </div>
          ))}
        </dl>
        <SubjectTopicFields subjectId={chosen[0]} topicId={chosen[1]} onChange={(s, t) => setChosen([s, t])} />
        <QuestionFields {...counts} onChange={(patch) => setCounts((c) => ({ ...c, ...patch }))} />
        <PagesField value={pages} onChange={setPages} />
        <label class="block">
          <span class="mb-1 block text-xs text-fg-2">{common.notesOptional}</span>
          <textarea
            class="field h-28 w-full py-2"
            maxLength={MAX_NOTES_LENGTH}
            placeholder={msg.notesPlaceholder}
            value={notes}
            onInput={(e) => setNotes(e.currentTarget.value)}
          />
        </label>
        {error && (
          <p class="text-xs text-danger" role="alert">
            {error}
          </p>
        )}
        <div class="flex justify-end gap-2">
          <button type="button" class="btn" onClick={onClose}>
            {common.cancel}
          </button>
          <button type="submit" class="btn-primary" disabled={busy}>
            {msg.saveActivity}
          </button>
        </div>
      </form>
    </Modal>
  );
}
