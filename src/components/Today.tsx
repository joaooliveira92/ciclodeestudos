import { CalendarCheck, CircleCheck, Download, Play, RefreshCw, SkipForward } from 'lucide-preact';
import { useState } from 'preact/hooks';
import type { AppState, Backup, EmphasisChange, OnboardingInput, QuestionTopic, Round, StudyPhase } from '../db/types';
import { MAX_ACTIVITY_MINUTES, MAX_ACTIVITY_SECONDS } from '../db/types';
import { downloadBackup } from '../backup';
import { backupDue, hasHistory } from '../domain/backup';
import { formatClock } from '../domain/activity';
import { formatDate } from '../domain/date';
import { currentStreak, restDays, studiedDays } from '../domain/annual';
import { weeklyHours, type CycleItem } from '../domain/calc';
import { addDays, hoursOn, shortDate, weekDates } from '../domain/calendar';
import { formatDecimal, formatMinutes } from '../domain/format';
import { daysToExam, phaseDays, reviewSchedule, volumeSpike } from '../domain/phase';
import { daysBetween, formatAccuracy, roundLabels, score } from '../domain/questions';
import { datedPasses, periodSummary } from '../domain/stats';
import { useScoreMode } from '../state/scoreMode';
import { pace } from '../domain/analytics';
import type { Offer } from '../domain/offer';
import { needsOnboarding } from '../domain/onboarding';
import type { PracticeResult } from '../domain/practice';
import type { Split } from '../domain/split';
import { dueReviews, lastStudy, nextSession, nextStudy, weekReview, withSession, type WeekReview } from '../domain/today';
import { messages } from '../i18n/locale';
import { unlockAlarm } from '../state/alarm';
import { chooseAutoBackup, resumeAutoBackup, useAutoBackupStatus } from '../state/autoBackup';
import { snoozeBackup, useBackupLog } from '../state/backupLog';
import { askToNotify } from '../state/notify';
import { elapsedSeconds, skipBreak, startSession, useBreak, useSession, useStale } from '../state/timer';
import { useToday } from '../state/useToday';
import { loadFailed } from '../lazy';
import { OnboardingWizard } from '../views';
import { EmptyState } from './EmptyState';
import { Hint } from './Hint';
import { PanelHeader } from './PanelHeader';
import { PhaseCard } from './PhaseCard';
import { PlanOffer } from './PlanOffer';
import { StudySplit } from './StudySplit';
import { RoundCell } from './RoundCell';
import { SIDE_PANEL, SidePanelLayout } from './SidePanelLayout';
import { SubjectMark } from './SubjectMark';
import en from '../locales/en-US/components/Today';
import pt from '../locales/pt-BR/components/Today';

const msg = messages(en, pt);

/** A long backlog is worked a few at a time; the rest stays in the ledger. */
const SHOWN = 8;


function Meter({ label, done, planned }: { label: string; done: number; planned: number }) {
  const text = planned > 0 ? msg.of(formatMinutes(done), formatMinutes(planned)) : formatMinutes(done);
  return (
    <div>
      <p class="flex justify-between gap-3 text-xs">
        <span class="text-fg-2">{label}</span>
        <span class="num">{text}</span>
      </p>
      {planned > 0 && (
        <div
          class="mt-1.5 h-2 overflow-hidden rounded-full bg-surface"
          role="meter"
          aria-label={label}
          aria-valuemin={0}
          aria-valuemax={planned}
          aria-valuenow={Math.min(done, planned)}
          aria-valuetext={text}
        >
          <div class={`h-full ${done >= planned ? 'bg-ok' : 'bg-fg'}`} style={{ width: `${Math.min(100, (done / planned) * 100)}%` }} />
        </div>
      )}
    </div>
  );
}

function Verdict({ review, spike }: { review: WeekReview; spike: number | null }) {
  const { behind, left, daysLeft, daily, over, keepsMissing } = review;
  return (
    <div class="space-y-1">
      {/* A sudden jump is not something to praise, whatever the plan says. */}
      <p class={`font-semibold ${spike !== null ? 'text-warn' : behind > 0 ? '' : 'text-ok'}`}>
        {left === 0 ? msg.met : behind > 0 ? msg.behind(formatMinutes(behind)) : msg.onPlan}
      </p>
      {spike !== null && <p class="text-xs text-warn">{msg.spike(spike)}</p>}
      {left > 0 && (
        <p class="text-xs text-fg-2">
          {daysLeft === 0
            ? msg.missed(formatMinutes(left))
            : over > 0
              ? msg.letGo(formatMinutes(over), daysLeft)
              : daily === null
                ? msg.keepTo(daysLeft)
                : msg.catchUp(formatMinutes(daily), daysLeft)}
        </p>
      )}
      {keepsMissing && (
        <p class="text-xs text-fg-2">
          {msg.keepsMissing}{' '}
          <a class="underline" href="#cycle">
            {msg.adjust}
          </a>
        </p>
      )}
    </div>
  );
}

interface Props {
  /** The page's heading, read out only. */
  title: string;
  state: AppState;
  /** The ledger as the screens count it. */
  questions: QuestionTopic[];
  /** Results from outside the ledger's passes. */
  extra: PracticeResult[];
  items: CycleItem[];
  onSetRound: (id: number, index: number, round: Round) => void;
  onExport: () => Promise<Backup>;
  /** Whether the student asked for the timer bar, to pick what to study. */
  choosing: boolean;
  onChoosing: (choosing: boolean) => void;
  /** Resolves to whether the first set-up was stored. */
  onCompleteOnboarding: (input: OnboardingInput) => Promise<boolean>;
  offer: Offer | null;
  /** The plan's theory and questions, by subject. */
  splits: Map<number, Split>;
  onActivate: (ids: number[]) => void;
  onSetPhase: (phase: StudyPhase, changes: EmphasisChange[]) => void;
}

export function Today({ title, state, questions, extra, items, onSetRound, onExport, choosing, onChoosing, onCompleteOnboarding, offer, onActivate, splits, onSetPhase }: Props) {
  const today = useToday();
  const [scoreMode] = useScoreMode();
  // Mounted from the first opening on, so that closing it keeps what was typed.
  const [wizard, setWizard] = useState<'unused' | 'open' | 'closed'>('unused');
  const openWizard = () => OnboardingWizard.need().then(() => setWizard('open'), loadFailed);
  const backup = useBackupLog();
  const auto = useAutoBackupStatus();
  const stuck = auto.mode === 'paused' || auto.mode === 'failed';
  // Nothing to ask while the file is looked up or kept up to date.
  const remind = (auto.mode === 'unsupported' || auto.mode === 'off') && backupDue(backup.last, backup.snoozed, today);
  const session = useSession();
  const stale = useStale(session);
  const rest = useBreak();
  const phase = state.profile.study_phase;
  const gaps = reviewSchedule(phase, state.config.review_gaps);
  const next = nextStudy(items, state.cursor);
  const last = next && lastStudy(state.activities, questions, next.item.subject.id);
  const days = phaseDays(state.days, phase);
  const reviews = dueReviews(questions, today, gaps);
  const signal = next?.item.signal;

  const studied = studiedDays(state.studyLog, today);
  const streak = currentStreak(studied, today, restDays(state.days));
  // The meters and the verdict count the session before it is saved; the streak waits for it to be.
  const effort = session ? withSession(studied, session.startedAt, Math.min(MAX_ACTIVITY_SECONDS, elapsedSeconds(session))) : studied;
  const week = weekDates(today).reduce((sum, date) => sum + (effort.get(date) ?? 0), 0);
  const review = weekReview(days, effort, today);
  const spike = phase === 'pre' ? volumeSpike(effort, today) : null;
  const examIn = daysToExam(state.profile.exam_date, today);
  const names = new Map(state.subjects.map((s) => [s.id, s.name]));
  const split = next?.minutes == null ? null : nextSession(next.minutes, state.config.ideal_max_minutes);
  const minutes = split && Math.min(split.minutes, MAX_ACTIVITY_MINUTES);
  const questionPace = state.profile.exam_date === null ? null : pace(questions, gaps, today, state.profile.exam_date, extra);

  const lastDays = periodSummary(datedPasses(questions, gaps, extra).dated, addDays(today, -6), today);

  return (
    <SidePanelLayout
      side={
        <section class={SIDE_PANEL} aria-labelledby="today-effort">
          <PanelHeader id="today-effort" eyebrow={msg.effort} title={msg.progress} />
          <div class="space-y-4 px-5 py-5 pinned:min-h-0 pinned:overflow-y-auto pinned:[scrollbar-width:thin]">
            {review && <Verdict review={review} spike={spike} />}
            <Meter label={msg.today} done={effort.get(today) ?? 0} planned={Math.round(hoursOn(days, today) * 60)} />
            <Meter label={msg.week} done={week} planned={review?.weeks[0].planned ?? Math.round(weeklyHours(days) * 60)} />
            {review?.weeks.slice(1).map(({ from, planned, done }) => (
              <Meter key={from} label={msg.weekOf(shortDate(from), shortDate(addDays(from, 6)))} done={done} planned={planned} />
            ))}
            {review && review.weeks.length > 1 && <p class="text-xs text-fg-2">{msg.basis}</p>}
          </div>
          <footer class="mt-auto border-t border-line px-5 py-4">
            <dl class="space-y-1.5">
              <div class="flex justify-between gap-3">
                <dt class="text-fg-2">{msg.streak}</dt>
                <dd class="num">{msg.days(streak)}</dd>
              </div>
              {lastDays.total > 0 && (
                <div class="flex justify-between gap-3">
                  <dt class="shrink-0 text-fg-2">{msg.lastDays}</dt>
                  <dd class="num text-right">
                    <a class="underline" href="#statistics">
                      {msg.lastDaysSum(formatDecimal(lastDays.total), formatAccuracy(score(lastDays.correct, lastDays.total, scoreMode)), scoreMode === 'net')}
                    </a>
                  </dd>
                </div>
              )}
              {examIn !== null && (
                <div class="flex justify-between gap-3">
                  <dt class="flex items-center gap-1.5 text-fg-2">
                    <CalendarCheck size={14} aria-hidden="true" />
                    {msg.exam}
                  </dt>
                  <dd class="num">{msg.examIn(examIn)}</dd>
                </div>
              )}
              {questionPace !== null && questionPace.needed !== null && questionPace.needed > 0 && (
                <div class="flex justify-between gap-3">
                  <dt class="shrink-0 text-fg-2">{msg.questions}</dt>
                  <dd class="num text-right">
                    {msg.pace(formatDecimal(Math.ceil(questionPace.needed)), formatDecimal(Math.round(questionPace.current)))}
                  </dd>
                </div>
              )}
            </dl>
          </footer>
        </section>
      }
    >
      <h1 class="sr-only">{title}</h1>
      {wizard !== 'unused' && (
        <OnboardingWizard
          catalog={state.catalog}
          open={wizard === 'open'}
          onClose={() => setWizard('closed')}
          onComplete={async (input) => {
            if (await onCompleteOnboarding(input)) location.hash = 'cycle';
          }}
        />
      )}
      {hasHistory(state) && stuck && (
        <section class="panel flex flex-wrap items-center gap-x-6 gap-y-3 border-warn! px-5 py-4" aria-labelledby="today-auto-backup">
          <div class="min-w-60 flex-1">
            <h2 id="today-auto-backup" class="font-semibold">
              {msg.stuckTitle}
            </h2>
            <p class="mt-1 text-fg-2">{auto.mode === 'paused' ? msg.autoPaused(auto.name) : msg.autoFailed(auto.name)}</p>
          </div>
          <button type="button" class="btn-primary" onClick={() => void resumeAutoBackup()}>
            {msg.resume}
          </button>
        </section>
      )}
      <PhaseCard state={state} onSetPhase={onSetPhase} />
      {/* Only an offer ready to take: what holds one back is told in the subject manager. */}
      {offer && !offer.blocked && (
        <section class="panel px-5 py-4" aria-label={msg.planOffer}>
          <PlanOffer offer={offer} onActivate={onActivate} />
        </section>
      )}
      <section class="panel" aria-labelledby="today-study">
        <PanelHeader id="today-study" eyebrow={msg.now} title={msg.study} />
        {!next ? (
          <EmptyState
            icon={RefreshCw}
            title={msg.emptyTitle}
            action={
              needsOnboarding(state) ? (
                <button
                  type="button"
                  class="btn-primary"
                  aria-haspopup="dialog"
                  onClick={openWizard}
                  onPointerEnter={OnboardingWizard.warm}
                  onFocus={OnboardingWizard.warm}
                >
                  {msg.build}
                </button>
              ) : (
                <a class="btn-primary" href="#cycle">
                  {msg.build}
                </a>
              )
            }
          >
            {msg.empty}
          </EmptyState>
        ) : (
          <div class="space-y-4 px-5 py-5">
            <div>
              <p class="text-2xl font-semibold break-words">
                <SubjectMark id={next.item.subject.id} class="mr-2.5" />
                {next.item.subject.name}
              </p>
              <p class="mt-1 flex items-center gap-1 text-fg-2">
                {next.continuing ? msg.continuing : msg.nextInCycle}
                <Hint
                  label={msg.how}
                  text={
                    <>
                      {splits.has(next.item.subject.id) && <StudySplit split={splits.get(next.item.subject.id)!} />}
                      <p>{msg.mix[phase]}</p>
                    </>
                  }
                />
              </p>
              {split && split.sessions > 1 && (
                <p class="mt-1 text-fg-2">
                  {next.continuing
                    ? msg.splitLeft(next.minutes!, split.sessions)
                    : msg.split(
                        next.minutes!,
                        split.sessions,
                        // A block that doesn't divide evenly ends on a shorter session.
                        next.minutes! % split.sessions === 0 ? String(split.minutes) : msg.upTo(split.minutes),
                      )}
                </p>
              )}
              {next.minutes === null && <p class="mt-1 text-fg-2">{msg.noTime}</p>}
              {signal?.maintenance && <p class="mt-1 text-fg-2">{msg.maintenance}</p>}
            </div>
            {/* Something to look at while in the block: nothing here is due, or has to be ticked off. */}
            {!!signal?.weak.length && (
              <div class="border-l-2 border-warn pl-3">
                <h3 class="text-xs text-fg-2">{msg.weak}</h3>
                <ul class="mt-1 space-y-1">
                  {signal.weak.map((topic) => (
                    <li key={topic.id} class="flex justify-between gap-3">
                      <span class="min-w-0 font-medium break-words">{topic.topic}</span>
                      <span class="num shrink-0 text-fg-2">{formatAccuracy(topic.accuracy)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {(last?.topic || last?.noted) && (
              <dl class="space-y-2 border-l-2 border-line pl-3">
                {last.topic && (
                  <div>
                    <dt class="text-xs text-fg-2">{msg.lastTopic}</dt>
                    <dd class="font-medium break-words">{last.topic.topic}</dd>
                  </div>
                )}
                {last.noted && (
                  <div>
                    <dt class="text-xs text-fg-2">
                      <a class="underline" href={`#activity/${last.noted.id}`}>
                        {msg.lastNote(formatDate(last.noted.date))}
                      </a>
                    </dt>
                    {/* A long note is cut here; the link above has all of it. */}
                    <dd class="line-clamp-3 break-words whitespace-pre-line">{last.noted.notes}</dd>
                  </div>
                )}
              </dl>
            )}
            {session ? (
              <p class="text-warn" role="status">
                {stale ? msg.stale : session.done ? msg.done : session.since === null ? msg.paused : msg.running}
              </p>
            ) : rest !== null ? (
              <div class="flex flex-wrap items-center gap-3">
                <p class="num font-semibold">{msg.onBreak(formatClock(rest))}</p>
                <button type="button" class="btn gap-1.5" data-cmd="timer" onClick={skipBreak}>
                  <SkipForward size={14} aria-hidden="true" />
                  {msg.skipBreak}
                </button>
              </div>
            ) : (
              <div class="flex flex-wrap items-center gap-x-5 gap-y-3">
                <button
                  type="button"
                  class="btn-primary w-full justify-center gap-1.5 sm:w-auto"
                  // With the bar open, the key starts what was picked there.
                  data-cmd={choosing ? undefined : 'timer'}
                  onClick={() => {
                    if (minutes !== null) {
                      unlockAlarm();
                      askToNotify();
                    }
                    onChoosing(false);
                    startSession(next.item.subject.id, last?.topic?.id ?? null, minutes);
                  }}
                >
                  <Play size={14} aria-hidden="true" />
                  {msg.start(minutes)}
                </button>
                <button
                  type="button"
                  class="text-fg-2 underline"
                  aria-expanded={choosing}
                  aria-controls="timer-bar"
                  onClick={() => onChoosing(!choosing)}
                >
                  {msg.other}
                </button>
              </div>
            )}
          </div>
        )}
      </section>

      {phase === 'pre' && (
        <section class="panel" aria-labelledby="today-reviews">
          <PanelHeader id="today-reviews" eyebrow={msg.review} title={msg.reviews}>
            <a class="btn" href="#questions">
              {msg.all}
            </a>
          </PanelHeader>
          {reviews.length === 0 ? (
            <p class="flex items-center gap-2 px-5 py-5 text-fg-2">
              <CircleCheck size={16} class="shrink-0 text-ok" aria-hidden="true" />
              {msg.none}
            </p>
          ) : (
            <ul class="divide-y divide-line">
              {reviews.slice(0, SHOWN).map(({ topic, index, due }) => (
                <li key={topic.id} class="flex items-center gap-3 px-5 py-3">
                  <div class="min-w-0 flex-1">
                    <p class="font-medium break-words">{topic.topic}</p>
                    <p class="text-xs text-fg-2">
                      {topic.subject_id !== null && (
                        <>
                          <SubjectMark id={topic.subject_id} class="mr-1.5" />
                          {names.get(topic.subject_id)} ·{' '}
                        </>
                      )}
                      {roundLabels()[index]} · {due === today ? msg.forToday : msg.late(daysBetween(due, today))}
                    </p>
                  </div>
                  <RoundCell topic={topic} index={index} today={today} gaps={gaps} onSave={(round) => onSetRound(topic.id, index, round)} />
                </li>
              ))}
            </ul>
          )}
          {reviews.length > SHOWN && <p class="border-t border-line px-5 py-3 text-xs text-fg-2">{msg.more(reviews.length - SHOWN)}</p>}
        </section>
      )}

      {/* A chore, so after the studying. The stopped notice stays on top: a backup relied on is not being written. */}
      {hasHistory(state) && remind && (
        <section class="panel flex flex-wrap items-center gap-x-6 gap-y-3 border-warn! px-5 py-4" aria-labelledby="today-backup">
          <div class="min-w-60 flex-1">
            <h2 id="today-backup" class="font-semibold">
              {msg.backupTitle}
            </h2>
            <p class="mt-1 text-fg-2">{backup.last === null ? msg.neverBackedUp : msg.oldBackup(formatDate(backup.last))}</p>
          </div>
          <div class="flex flex-wrap gap-2">
            {auto.mode === 'off' && (
              <button type="button" class="btn" onClick={() => void chooseAutoBackup()}>
                {msg.automatic}
              </button>
            )}
            <button type="button" class="btn" onClick={() => snoozeBackup(today)}>
              {msg.later}
            </button>
            <button type="button" class="btn-primary gap-1.5" onClick={() => void downloadBackup(onExport)}>
              <Download size={14} aria-hidden="true" />
              {msg.backupButton}
            </button>
          </div>
        </section>
      )}
    </SidePanelLayout>
  );
}
