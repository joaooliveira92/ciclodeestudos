import { BellOff, Pause, Play, Save, Trash2 } from 'lucide-preact';
import { useContext, useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { MAX_ACTIVITY_MINUTES, MAX_ACTIVITY_SECONDS, MAX_NOTES_LENGTH, type StudyCursor } from '../db/types';
import { isActive, type CycleItem } from '../domain/calc';
import { efficiency, formatClock, formatPauses } from '../domain/activity';
import { timeInSaoPaulo, todayInSaoPaulo } from '../domain/date';
import { commitQuestions } from '../domain/parse';
import { blockMinutes, cursorAfterSession } from '../domain/progress';
import { formatAccuracy } from '../domain/questions';
import { lazy, loadFailed } from '../lazy';
import { Catalog } from '../state/catalog';
import { confirm } from '../state/confirm';
import { ring, unlockAlarm } from '../state/alarm';
import {
  beat,
  discardSession,
  elapsedSeconds,
  pauseSession,
  remainingSeconds,
  resumeSession,
  sessionPause,
  settleAway,
  silenceAlarm,
  startSession,
  useSession,
  type Session,
} from '../state/timer';
import { toast } from '../state/toast';
import { QuestionFields } from './QuestionFields';
import { SubjectMark } from './SubjectMark';
import { SubjectTopicFields } from './SubjectTopicFields';

const Modal = lazy(() => import('./Modal').then((m) => m.Modal));

/** Keeps the running session honest: what it missed, the end of its countdown and the alarm. */
function useTicking(session: Session | null, tick: () => void) {
  const running = session !== null && session.since !== null;
  const counting = running && session.target !== null && !session.away;
  const ringing = session?.ringing === true;

  useEffect(() => {
    if (!running) return;
    const check = () => {
      beat();
      tick();
    };
    const leave = () => beat(true);
    check();
    const timer = setInterval(check, 250);
    addEventListener('pagehide', leave);
    document.addEventListener('visibilitychange', leave);
    return () => {
      clearInterval(timer);
      removeEventListener('pagehide', leave);
      document.removeEventListener('visibilitychange', leave);
    };
  }, [running]);

  useEffect(() => {
    if (!counting) return;
    const worker = new Worker(new URL('../state/alarm.worker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = () => beat();
    worker.postMessage(remainingSeconds(session!)! * 1000);
    // After a reload there was no click yet to allow the sound: the next one does.
    addEventListener('pointerdown', unlockAlarm);
    addEventListener('keydown', unlockAlarm);
    return () => {
      worker.terminate();
      removeEventListener('pointerdown', unlockAlarm);
      removeEventListener('keydown', unlockAlarm);
    };
  }, [counting, session?.since, session?.target]);

  useEffect(() => (ringing ? ring() : undefined), [ringing]);
}

interface Props {
  cursor: StudyCursor;
  items: CycleItem[];
}

/** The study timer, at the foot of every page. */
export function TimerBar({ cursor, items }: Props) {
  const { subjects, questions } = useContext(Catalog);
  const session = useSession();
  const [picked, setPicked] = useState<[number | null, number | null] | null>(null);
  const [duration, setDuration] = useState('');
  const [saving, setSaving] = useState(false);
  const [, tick] = useState(0);
  const bar = useRef<HTMLElement>(null);
  const running = session !== null && session.since !== null;

  useTicking(session, () => tick((n) => n + 1));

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

  // Until something is picked, the subject where the student stopped.
  const [subjectId, topicId] = picked ?? [cursor.stopped_subject_id, null];
  const minutes = duration.trim() === '' ? null : Number(duration);
  const validMinutes = minutes === null || (Number.isInteger(minutes) && minutes >= 1 && minutes <= MAX_ACTIVITY_MINUTES);
  const startable = validMinutes && subjects.some((s) => s.id === subjectId && isActive(s));
  const item = items.find((i) => i.subject.id === subjectId);
  const block = item ? blockMinutes(item.allocated, cursor, item.subject.id) : null;
  const remaining = session && remainingSeconds(session);
  const subject = subjects.find((s) => s.id === session?.subjectId);
  const topic = questions.find((t) => t.id === session?.topicId);

  return (
    <footer ref={bar} class="timer-bar border-t border-line-strong bg-panel" aria-label="Cronômetro">
      <div class="shell flex min-h-14 flex-wrap items-center gap-x-4 gap-y-2 py-2">
        {session === null ? (
          <>
            <SubjectTopicFields
              class="w-full sm:w-auto sm:max-w-xl sm:flex-1"
              captions={false}
              subjectId={subjectId}
              topicId={topicId}
              onChange={(s, t) => setPicked([s, t])}
            />
            <label class="flex items-center gap-2 text-xs text-fg-2">
              <span class="max-sm:sr-only">Regressiva</span>
              <input
                class={`field num w-20 text-right ${validMinutes ? '' : 'border-danger!'}`}
                inputMode="numeric"
                placeholder="min"
                aria-label="Contagem regressiva em minutos (opcional)"
                aria-invalid={!validMinutes}
                value={duration}
                onInput={(e) => setDuration(e.currentTarget.value)}
              />
            </label>
            {block !== null && (
              <button type="button" class="btn" onClick={() => setDuration(String(block))}>
                Bloco: {block} min
              </button>
            )}
            <button
              type="button"
              class="btn-primary ml-auto gap-1.5"
              disabled={!startable}
              data-cmd="timer"
              onClick={() => {
                if (minutes !== null) unlockAlarm();
                startSession(subjectId!, topicId, minutes);
              }}
            >
              <Play size={14} aria-hidden="true" />
              <span class="max-sm:sr-only">Iniciar</span>
            </button>
          </>
        ) : (
          <>
            <span class={`size-2 rounded-full ${running ? 'live-dot bg-ok' : 'bg-warn'}`} aria-hidden="true" />
            <p class="num rise-in text-lg font-semibold" role="timer" aria-label={remaining === null ? 'Tempo de estudo' : 'Tempo restante'}>
              {formatClock(remaining ?? elapsedSeconds(session))}
            </p>
            <p class="rise-in min-w-0 flex-1 truncate" style={{ '--i': 1 }}>
              <SubjectMark id={session.subjectId} class="mr-2" />
              <span class="font-medium">{subject?.name || 'Sem disciplina'}</span>
              {topic && <span class="ml-2 text-xs text-fg-2">{topic.topic}</span>}
              {!running && !session.ringing && <span class="ml-2 text-xs text-warn">Pausado</span>}
            </p>
            {session.ringing && (
              <p class="flex items-center gap-2 text-sm font-medium text-warn" role="alert">
                Bloco concluído: hora de parar ou revisar.
                <button type="button" class="btn gap-1.5" onClick={silenceAlarm}>
                  <BellOff size={14} aria-hidden="true" />
                  Silenciar
                </button>
              </p>
            )}
            {session.away > 0 && (
              <p class="w-full text-sm text-warn" role="alert">
                O app ficou fechado ou suspenso por {formatClock(Math.round(session.away / 1000))}. Contar esse tempo como estudo?
              </p>
            )}
            <div key={String(running)} class="rise-in ml-auto flex gap-2">
              {session.away > 0 ? (
                <>
                  <button type="button" class="btn" onClick={() => settleAway(true)}>
                    Contar
                  </button>
                  <button type="button" class="btn-primary" onClick={() => settleAway(false)}>
                    Não contar
                  </button>
                </>
              ) : running ? (
                <button type="button" class="btn" data-cmd="timer" onClick={pauseSession}>
                  <Pause size={14} aria-hidden="true" />
                  Pausar
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    class="btn w-8 px-0!"
                    aria-label="Descartar sessão"
                    data-cmd="timer-discard"
                    onClick={() =>
                      void confirm({
                        title: 'Descartar sessão?',
                        description: `O tempo marcado (${formatClock(elapsedSeconds(session))}) não será registrado.`,
                        confirmLabel: 'Descartar',
                      }).then((yes) => yes && discardSession())
                    }
                  >
                    <Trash2 size={14} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    class="btn"
                    data-cmd="timer"
                    onClick={() => {
                      unlockAlarm();
                      resumeSession();
                    }}
                  >
                    <Play size={14} aria-hidden="true" />
                    Retomar
                  </button>
                  <button type="button" class="btn-primary gap-1.5" data-cmd="timer-save" onClick={() => {
                    silenceAlarm();
                    void Modal.need().then(() => setSaving(true), loadFailed);
                  }}>
                    <Save size={14} aria-hidden="true" />
                    Salvar
                  </button>
                </>
              )}
            </div>
          </>
        )}
      </div>
      {saving && session && (
        <FinishDialog session={session} cursor={cursor} items={items} onClose={() => setSaving(false)} onSaved={() => setPicked(null)} />
      )}
    </footer>
  );
}

/** Asks how the session went before it is stored. */
function FinishDialog({ session, cursor, items, onClose, onSaved }: Props & { session: Session; onClose: () => void; onSaved: () => void }) {
  const { subjects, actions } = useContext(Catalog);
  // The subject may have been deleted while the timer ran, so it can still be changed here.
  const [chosen, setChosen] = useState<[number | null, number | null]>([session.subjectId, session.topicId]);
  const [notes, setNotes] = useState('');
  const [counts, setCounts] = useState({ total: '', correct: '' });
  const [resume, setResume] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const seconds = Math.min(MAX_ACTIVITY_SECONDS, elapsedSeconds(session));
  const pause = sessionPause(session);

  const submit = async (e: Event) => {
    e.preventDefault();
    const [subjectId, topicId] = chosen;
    if (!subjects.some((s) => s.id === subjectId)) return setError('Escolha a disciplina.');
    if (seconds < 1) return setError('A sessão ainda não tem um segundo de estudo.');
    const results = commitQuestions(counts.total, counts.correct);
    if ('error' in results) return setError(results.error);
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
    });
    setBusy(false);
    if (!ok) return;
    const ids = items.map((i) => i.subject.id);
    if (resume) void actions.updateCursor(cursorAfterSession(cursor, ids, subjectId!, Math.max(1, Math.round(seconds / 60)), todayInSaoPaulo()));
    onSaved();
    discardSession();
    onClose();
    toast({ title: 'Atividade registrada' });
  };

  return (
    <Modal open onClose={onClose} title="Como foi a sessão?">
      <form class="mt-4 space-y-3" onSubmit={submit} noValidate>
        <dl class="grid grid-cols-3 gap-2" data-session>
          {(
            [
              ['Tempo de foco', formatClock(seconds)],
              ['Pausas', formatPauses(pause?.count ?? null, pause?.seconds ?? null)],
              ['Eficiência', formatAccuracy(efficiency(seconds, pause?.seconds ?? null))],
            ] as const
          ).map(([label, value]) => (
            <div key={label} class="rounded-md border border-line px-3 py-2">
              <dt class="text-xs text-fg-2">{label}</dt>
              <dd class="num mt-0.5 font-semibold">{value}</dd>
            </div>
          ))}
        </dl>
        {elapsedSeconds(session) > MAX_ACTIVITY_SECONDS && (
          <p class="text-xs text-warn" role="alert">
            A sessão passou de 24 horas: só 24 horas serão registradas.
          </p>
        )}
        <SubjectTopicFields subjectId={chosen[0]} topicId={chosen[1]} onChange={(s, t) => setChosen([s, t])} />
        <QuestionFields {...counts} onChange={(patch) => setCounts((c) => ({ ...c, ...patch }))} />
        <label class="block">
          <span class="mb-1 block text-xs text-fg-2">Anotações (opcional)</span>
          <textarea
            class="field h-28 w-full py-2"
            maxLength={MAX_NOTES_LENGTH}
            placeholder="Reflexões, um breve resumo ou dicas para depois"
            value={notes}
            onInput={(e) => setNotes(e.currentTarget.value)}
          />
        </label>
        <label class="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={resume} onChange={(e) => setResume(e.currentTarget.checked)} />
          Atualizar “Onde continuar”
        </label>
        {error && (
          <p class="text-xs text-danger" role="alert">
            {error}
          </p>
        )}
        <div class="flex justify-end gap-2">
          <button type="button" class="btn" onClick={onClose}>
            Cancelar
          </button>
          <button type="submit" class="btn-primary" disabled={busy}>
            Salvar atividade
          </button>
        </div>
      </form>
    </Modal>
  );
}
