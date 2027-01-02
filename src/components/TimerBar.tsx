import { BellOff, Pause, Play, Save, SkipForward, Trash2 } from 'lucide-preact';
import { useContext, useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { MAX_ACTIVITY_MINUTES, MAX_ACTIVITY_SECONDS, MAX_NOTES_LENGTH, type StudyCursor } from '../db/types';
import { isActive, type CycleItem } from '../domain/calc';
import { formatClock } from '../domain/activity';
import { formatDayMonth, timeInSaoPaulo, todayInSaoPaulo } from '../domain/date';
import { commitPages, commitQuestions } from '../domain/parse';
import { blockMinutes, cursorAfterSession } from '../domain/progress';
import { nextStudy } from '../domain/today';
import { lazy, loadFailed } from '../lazy';
import { Catalog } from '../state/catalog';
import { confirm } from '../state/confirm';
import { ring, unlockAlarm } from '../state/alarm';
import { askToNotify } from '../state/notify';
import {
  awayFitsCountdown,
  beat,
  chooseShowElapsed,
  discardSession,
  elapsedSeconds,
  keepDraft,
  pauseSession,
  remainingSeconds,
  resumeSession,
  sessionDraft,
  sessionPause,
  settleAway,
  silenceAlarm,
  skipBreak,
  startSession,
  useBreak,
  useSession,
  useShowElapsed,
  useStale,
  type Draft,
  type Session,
} from '../state/timer';
import { useTitleClock } from '../state/title';
import { toast } from '../state/toast';
import { useMediaQuery } from '../state/useMediaQuery';
import { useWakeLock } from '../state/useWakeLock';
import type { View } from '../state/useView';
import { Checkbox } from '@/components/ui/checkbox';
import { MainNav } from './MainNav';
import { PagesField } from './PagesField';
import { QuestionCounts, QuestionNote, QuestionTypeField } from './QuestionFields';
import { SubjectMark } from './SubjectMark';
import { SubjectTopicFields } from './SubjectTopicFields';
import { common } from '../i18n/common';
import { messages } from '../i18n/locale';
import en from '../locales/en-US/components/TimerBar';
import pt from '../locales/pt-BR/components/TimerBar';
import { unit } from '../domain/format';

const msg = messages(en, pt);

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
    // Keeps the clock in the tab's title going while the tab is in the background.
    const worker = new Worker(new URL('../state/alarm.worker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = check;
    worker.postMessage({ every: 1000 });
    addEventListener('pagehide', leave);
    document.addEventListener('visibilitychange', leave);
    return () => {
      clearInterval(timer);
      worker.terminate();
      removeEventListener('pagehide', leave);
      document.removeEventListener('visibilitychange', leave);
    };
  }, [running]);

  useEffect(() => {
    if (!counting) return;
    const worker = new Worker(new URL('../state/alarm.worker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = () => beat();
    worker.postMessage({ after: remainingSeconds(session!)! * 1000 });
    return () => worker.terminate();
  }, [counting, session?.since, session?.target]);

  // After a reload there was no click yet to allow the sound: the next one does, also once it is ringing.
  useEffect(() => {
    if (!counting && !ringing) return;
    addEventListener('pointerdown', unlockAlarm);
    addEventListener('keydown', unlockAlarm);
    return () => {
      removeEventListener('pointerdown', unlockAlarm);
      removeEventListener('keydown', unlockAlarm);
    };
  }, [counting, ringing]);

  useEffect(() => (ringing ? ring() : undefined), [ringing]);
}

interface Props {
  cursor: StudyCursor;
  items: CycleItem[];
}

interface BarProps extends Props {
  view: View;
  suggested?: number;
  /** Whether the student asked for the bar, to pick what to study. */
  choosing: boolean;
  onChoosing: (choosing: boolean) => void;
}

/** The study timer, at the foot of every page; on a phone, the links and a button that opens it are under it. */
export function TimerBar({ view, cursor, items, suggested, choosing, onChoosing }: BarProps) {
  const { subjects, questions } = useContext(Catalog);
  const session = useSession();
  const showElapsed = useShowElapsed();
  const [picked, setPicked] = useState<[number | null, number | null] | null>(null);
  const [duration, setDuration] = useState('');
  const [saving, setSaving] = useState(false);
  const [, tick] = useState(0);
  const bar = useRef<HTMLElement>(null);
  const running = session !== null && session.since !== null;

  useTicking(session, () => tick((n) => n + 1));
  useWakeLock(running);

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

  // Until something is picked, the block the cycle asks for, or where the student stopped.
  const [subjectId, topicId] = picked ?? [suggested ?? cursor.stopped_subject_id, null];
  const minutes = duration.trim() === '' ? null : Number(duration);
  const validMinutes = minutes === null || (Number.isInteger(minutes) && minutes >= 1 && minutes <= MAX_ACTIVITY_MINUTES);
  const startable = validMinutes && subjects.some((s) => s.id === subjectId && isActive(s));
  const item = items.find((i) => i.subject.id === subjectId);
  const block = item ? blockMinutes(item.allocated, cursor, item.subject.id) : null;
  const stale = useStale(session);
  const rest = useBreak();
  const done = session?.done === true;
  // A session that can't go on has nothing left to count down.
  const remaining = session && !stale ? remainingSeconds(session) : null;
  // The time left, when that is the figure on the clock.
  const shown = showElapsed ? null : remaining;
  const subject = subjects.find((s) => s.id === session?.subjectId);
  const topic = questions.find((t) => t.id === session?.topicId);
  // A break runs on after its session is saved.
  const seconds = rest ?? (session === null ? null : (shown ?? elapsedSeconds(session)));
  const figure = seconds === null ? null : formatClock(seconds);
  useTitleClock(figure);
  const countFirst = session !== null && awayFitsCountdown(session);
  // Nothing under way: the bar is then only a way to start.
  const idle = session === null && rest === null;
  // The today page has its own way to start, and a phone has the play button: both wait to be asked.
  // A break is not shown on the today page.
  const away = session === null && view === 'today' && !choosing;
  const answerAway = (count: boolean) => {
    const undo = settleAway(count);
    if (!undo) return;
    toast({
      title: count ? msg.counted : msg.notCounted,
      action: { label: msg.undo, run: () => void (undo() || toast({ title: msg.cannotUndo })) },
    });
  };

  // On a phone what to study is picked in a dialog, not in the bar.
  const phone = useMediaQuery('(max-width: 47.999rem)');
  const countdown = (
    <label class="flex items-center gap-2 text-xs text-fg-2">
      <span class={phone ? '' : 'max-sm:sr-only'}>{msg.countdown}</span>
      <input
        class={`field num w-20 text-right ${validMinutes ? '' : 'border-danger!'}`}
        inputMode="numeric"
        placeholder={unit.minute}
        aria-label={msg.countdownLabel}
        aria-invalid={!validMinutes}
        value={duration}
        onInput={(e) => setDuration(e.currentTarget.value)}
      />
    </label>
  );
  const useBlock = block !== null && (
    <button type="button" class="btn" onClick={() => setDuration(String(block))}>
      {msg.block(block)}
    </button>
  );
  const startButton = (label: string) => (
    <button
      type="button"
      class="btn-primary ml-auto gap-1.5"
      disabled={!startable}
      data-cmd="timer"
      onClick={() => {
        if (minutes !== null) {
          unlockAlarm();
          askToNotify();
        }
        startSession(subjectId!, topicId, minutes);
        onChoosing(false);
      }}
    >
      <Play size={14} aria-hidden="true" />
      <span class={label}>{msg.start}</span>
    </button>
  );

  return (
    <footer
      ref={bar}
      id="timer-bar"
      class={`timer-bar border-t border-line-strong bg-panel ${away ? 'md:hidden' : ''}`}
      aria-label={msg.timer}
    >
      <div class={`shell min-h-14 flex-wrap items-center gap-x-4 gap-y-2 py-2 ${away || (phone && idle) ? 'hidden' : 'flex'}`}>
        {session === null && rest !== null ? (
          <>
            <span class="live-dot size-2 rounded-full bg-ok" aria-hidden="true" />
            <p class="num rise-in text-lg font-semibold" role="timer" aria-label={msg.breakLeft}>
              {figure}
            </p>
            <span class="rise-in text-xs text-fg-2">{msg.onBreak}</span>
            <SkipBreak class="ml-auto" />
          </>
        ) : session === null ? (
          !phone && <>
            <SubjectTopicFields
              class="w-full sm:w-auto sm:max-w-xl sm:flex-1"
              captions={false}
              searchable
              subjectId={subjectId}
              topicId={topicId}
              onChange={(s, t) => setPicked([s, t])}
            />
            {countdown}
            {useBlock}
            {startButton('max-sm:sr-only')}
          </>
        ) : (
          <>
            <span class={`size-2 rounded-full ${running || rest !== null ? 'live-dot bg-ok' : 'bg-warn'}`} aria-hidden="true" />
            <p
              class={`num rise-in text-lg font-semibold ${remaining === null ? '' : 'cursor-pointer touch-manipulation select-none'}`}
              role="timer"
              aria-label={rest !== null ? msg.breakLeft : shown === null ? msg.studyTime : msg.timeLeft}
              title={remaining === null ? undefined : msg.switchClock}
              onDblClick={remaining === null ? undefined : () => chooseShowElapsed(!showElapsed)}
            >
              {figure}
            </p>
            {(rest !== null || done || remaining !== null) && (
              <span class="rise-in text-xs text-fg-2">
                {rest !== null ? msg.onBreak : done ? msg.studied : showElapsed ? msg.elapsed : msg.left}
              </span>
            )}
            <p class="rise-in min-w-0 flex-1 truncate" style={{ '--i': 1 }}>
              <SubjectMark id={session.subjectId} class="mr-2" />
              <span class="font-medium">{subject?.name || common.noSubject}</span>
              {topic && <span class="ml-2 text-xs text-fg-2">{topic.topic}</span>}
              {!running && !session.ringing && !stale && (
                <span class="ml-2 text-xs text-warn">{done ? msg.done : msg.paused}</span>
              )}
            </p>
            {done && rest !== null && (
              <span class="num text-xs text-fg-2 max-sm:w-full">
                {msg.studied} {formatClock(elapsedSeconds(session))}
              </span>
            )}
            {stale && (
              <p class="w-full text-sm text-warn" role="alert">
                {msg.stale(formatDayMonth(todayInSaoPaulo(new Date(session.startedAt))))}
              </p>
            )}
            {session.ringing && (
              <p class="flex items-center gap-2 text-sm font-medium text-warn" role="alert">
                {msg.blockDone}
                <button type="button" class="btn gap-1.5" onClick={silenceAlarm}>
                  <BellOff size={14} aria-hidden="true" />
                  {msg.silence}
                </button>
              </p>
            )}
            {session.away > 0 && (
              <p class="w-full text-sm text-warn" role="alert">
                {msg.away(formatClock(Math.round(session.away / 1000)))}
              </p>
            )}
            <div key={String(running)} class="rise-in ml-auto flex gap-2">
              {session.away > 0 ? (
                <>
                  <button type="button" class={countFirst ? 'btn-primary' : 'btn'} onClick={() => answerAway(true)}>
                    {msg.count}
                  </button>
                  <button type="button" class={countFirst ? 'btn' : 'btn-primary'} onClick={() => answerAway(false)}>
                    {msg.dontCount}
                  </button>
                </>
              ) : running ? (
                <button type="button" class="btn" data-cmd="timer" onClick={pauseSession}>
                  <Pause size={14} aria-hidden="true" />
                  {msg.pause}
                </button>
              ) : (
                <>
                  {rest !== null && <SkipBreak />}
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
                      }).then((yes) => {
                        if (!yes) return;
                        skipBreak();
                        discardSession();
                      })
                    }
                  >
                    <Trash2 size={14} aria-hidden="true" />
                  </button>
                  {!stale && !done && (
                    <button
                      type="button"
                      class="btn"
                      data-cmd="timer"
                      onClick={() => {
                        unlockAlarm();
                        if (session.target !== null) askToNotify();
                        resumeSession();
                      }}
                    >
                      <Play size={14} aria-hidden="true" />
                      {msg.resume}
                    </button>
                  )}
                  <button type="button" class="btn-primary gap-1.5" data-cmd="timer-save" onClick={() => {
                    silenceAlarm();
                    void Modal.need().then(() => setSaving(true), loadFailed);
                  }}>
                    <Save size={14} aria-hidden="true" />
                    {common.save}
                  </button>
                </>
              )}
            </div>
          </>
        )}
      </div>
      <div class={`flex items-center gap-1 border-line px-2 py-1.5 md:hidden ${away || idle ? '' : 'border-t'}`}>
        <MainNav current={view} className="min-w-0 flex-1" />
        <button
          type="button"
          class="btn-primary size-11 shrink-0 rounded-full px-0! disabled:opacity-35"
          aria-label={msg.openPicker}
          aria-haspopup="dialog"
          // Under way, the bar above already has the clock and its buttons.
          disabled={!idle}
          onClick={() => onChoosing(true)}
        >
          <Play size={18} aria-hidden="true" />
        </button>
      </div>
      {phone && idle && choosing && (
        <Modal open onClose={() => onChoosing(false)} title={msg.openPicker}>
          <div class="mt-4 space-y-3">
            <SubjectTopicFields class="grid-cols-1!" subjectId={subjectId} topicId={topicId} onChange={(s, t) => setPicked([s, t])} />
            <div class="flex flex-wrap items-center gap-2">
              {countdown}
              {useBlock}
            </div>
            <div class="flex">{startButton('')}</div>
          </div>
        </Modal>
      )}
      {saving && session && (
        <FinishDialog session={session} cursor={cursor} items={items} onClose={() => setSaving(false)} onSaved={() => setPicked(null)} />
      )}
    </footer>
  );
}

function SkipBreak({ class: extra = '' }: { class?: string }) {
  return (
    <button type="button" class={`btn gap-1.5 ${extra}`} data-cmd="timer" onClick={skipBreak}>
      <SkipForward size={14} aria-hidden="true" />
      {msg.skipBreak}
    </button>
  );
}

/** Asks how the session went before it is stored. */
function FinishDialog({ session, cursor, items, onClose, onSaved }: Props & { session: Session; onClose: () => void; onSaved: () => void }) {
  const { subjects, actions } = useContext(Catalog);
  // Kept outside the dialog as it is typed, so that closing it or reloading loses nothing.
  const [draft, setDraft] = useState(() => sessionDraft(session));
  const update = (patch: Partial<Draft>) => {
    const next = { ...draft, ...patch };
    keepDraft(session, next);
    setDraft(next);
  };
  const { notes, total, correct, type, pages } = draft;
  // The subject may have been deleted while the timer ran, so it can still be changed here.
  const chosen = draft.choice ?? [session.subjectId, session.topicId];
  // Open again when something is already written there. Null until the box is touched: then only the
  // block the cycle asks for moves it.
  const [details, setDetails] = useState(() => !!(notes || type || pages) || draft.resume !== null);
  const isBlock = nextStudy(items, cursor)?.item.subject.id === chosen[0];
  const resume = draft.resume ?? isBlock;
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const seconds = Math.min(MAX_ACTIVITY_SECONDS, elapsedSeconds(session));
  const pause = sessionPause(session);

  const submit = async (e: Event) => {
    e.preventDefault();
    const [subjectId, topicId] = chosen;
    if (!subjects.some((s) => s.id === subjectId)) return setError(common.chooseSubjectError);
    if (seconds < 1) return setError(msg.tooShort);
    const results = commitQuestions(total, correct);
    const read = commitPages(pages);
    // The pages field may be out of sight.
    if ('error' in read) setDetails(true);
    if ('error' in results) return setError(results.error);
    if ('error' in read) return setError(read.error);
    setBusy(true);
    const started = new Date(session.startedAt);
    const date = todayInSaoPaulo(started);
    const ok = await actions.addActivity({
      date,
      startTime: timeInSaoPaulo(started),
      subjectId: subjectId!,
      topicId,
      seconds,
      mode: 'timer',
      notes: notes.trim(),
      pause,
      questions: results.questions,
      questionType: type || null,
      pages: read.pages,
    });
    setBusy(false);
    if (!ok) return;
    const ids = items.map((i) => i.subject.id);
    if (resume) void actions.advanceCursor(cursorAfterSession(cursor, ids, subjectId!, Math.max(1, Math.round(seconds / 60)), date));
    onSaved();
    discardSession();
    onClose();
    toast({ title: msg.registered });
  };

  return (
    <Modal open onClose={onClose} title={msg.finish}>
      <form class="mt-4 space-y-3" onSubmit={submit} noValidate>
        <dl class="flex items-center justify-between rounded-md border border-line px-3 py-2" data-session>
          <dt class="text-xs text-fg-2">{msg.focus}</dt>
          <dd class="num font-semibold">{formatClock(seconds)}</dd>
        </dl>
        {elapsedSeconds(session) > MAX_ACTIVITY_SECONDS && (
          <p class="text-xs text-warn" role="alert">
            {msg.overADay}
          </p>
        )}
        <SubjectTopicFields
          subjectId={chosen[0]}
          topicId={chosen[1]}
          onChange={(s, t) => update({ choice: [s, t], ...(s !== chosen[0] && { resume: null }) })}
        />
        <div>
          <div class="grid grid-cols-2 gap-3">
            <QuestionCounts total={total} correct={correct} onChange={update} />
          </div>
          <QuestionNote />
        </div>
        <details open={details} onToggle={(e) => setDetails(e.currentTarget.open)}>
          <summary class="cursor-pointer py-1 text-sm text-fg-2 hover:text-fg pointer-coarse:py-3">{msg.addDetails}</summary>
          <div class="mt-2 space-y-3">
            <div class="grid grid-cols-2 gap-3">
              <QuestionTypeField total={total} correct={correct} type={type} onChange={update} />
              <PagesField value={pages} onChange={(pages) => update({ pages })} />
            </div>
            <label class="block">
              <span class="mb-1 block text-xs text-fg-2">{common.notesOptional}</span>
              <textarea
                class="field h-16 w-full py-2"
                maxLength={MAX_NOTES_LENGTH}
                placeholder={msg.notesPlaceholder}
                value={notes}
                onInput={(e) => update({ notes: e.currentTarget.value })}
              />
            </label>
            <label class="flex items-center gap-2 text-sm">
              <Checkbox checked={resume} onCheckedChange={(checked) => update({ resume: checked === true })} />
              {isBlock ? msg.updateResume : msg.resumeFromHere}
            </label>
          </div>
        </details>
        {error && (
          <p class="text-xs text-danger" role="alert">
            {error}
          </p>
        )}
        <div class="flex justify-end">
          <button type="submit" class="btn-primary" disabled={busy}>
            {msg.saveActivity}
          </button>
        </div>
      </form>
    </Modal>
  );
}
