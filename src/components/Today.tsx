import { CalendarCheck, CircleCheck, Download, Play, RefreshCw, SkipForward } from 'lucide-preact';
import { useState } from 'preact/hooks';
import type { AppState, Backup, OnboardingInput, QuestionTopic, Round } from '../db/types';
import { MAX_ACTIVITY_MINUTES } from '../db/types';
import { downloadBackup } from '../backup';
import { backupDue, hasHistory } from '../domain/backup';
import { formatClock } from '../domain/activity';
import { formatDate } from '../domain/date';
import { currentStreak, restDays, studiedDays } from '../domain/annual';
import { weeklyHours, type CycleItem } from '../domain/calc';
import { addDays, hoursOn, shortDate, weekDates } from '../domain/calendar';
import { formatDecimal, formatHoursMinutes } from '../domain/format';
import { daysBetween, ROUND_LABELS } from '../domain/questions';
import { pace } from '../domain/analytics';
import { needsOnboarding } from '../domain/onboarding';
import type { PracticeResult } from '../domain/practice';
import { dueReviews, nextSession, nextStudy, weekReview, type WeekReview } from '../domain/today';
import { messages } from '../i18n/locale';
import { unlockAlarm } from '../state/alarm';
import { chooseAutoBackup, resumeAutoBackup, useAutoBackupStatus } from '../state/autoBackup';
import { snoozeBackup, useBackupLog } from '../state/backupLog';
import { askToNotify } from '../state/notify';
import { skipBreak, startSession, useBreak, useSession, useStale } from '../state/timer';
import { useToday } from '../state/useToday';
import { loadFailed } from '../lazy';
import { OnboardingWizard } from '../views';
import { EmptyState } from './EmptyState';
import { PanelHeader } from './PanelHeader';
import { RoundCell } from './RoundCell';
import { SIDE_PANEL, SidePanelLayout } from './SidePanelLayout';
import { SubjectMark } from './SubjectMark';

const msg = messages(
  {
    now: 'Agora',
    study: 'Estude agora',
    continuing: 'Continue o bloco que ficou pela metade.',
    nextInCycle: 'Próximo bloco do seu ciclo.',
    split: (minutes: number, sessions: number, each: string) => `Bloco de ${minutes} min: ${sessions} sessões de ${each}, com pausa entre elas.`,
    splitLeft: (minutes: number, sessions: number) => `Faltam ${minutes} min deste bloco: faça em ${sessions} sessões, com pausa entre elas.`,
    upTo: (minutes: number) => `até ${minutes}`,
    questions: 'Questões por dia',
    pace: (needed: string, current: string) => `${needed} até a prova; você faz ${current}`,
    noTime: 'Informe sua disponibilidade no Ciclo Pré para saber quanto dura cada bloco.',
    start: (minutes: number | null) => (minutes === null ? 'Começar a estudar' : `Começar ${minutes} min`),
    running: 'Sessão em andamento. Pause e salve na barra do cronômetro.',
    paused: 'Sessão pausada. Retome ou salve na barra do cronômetro.',
    done: 'Bloco concluído. Salve na barra do cronômetro para começar o próximo.',
    onBreak: (time: string) => `Pausa: ${time}`,
    skipBreak: 'Pular pausa',
    stale: 'Há uma sessão de outro dia. Salve ou descarte na barra do cronômetro para começar.',
    other: 'Estudar outra coisa',
    emptyTitle: 'Monte seu ciclo de estudos',
    empty: 'Informe suas horas da semana e suas disciplinas. Depois, esta tela diz o que estudar.',
    build: 'Montar o ciclo',
    effort: 'Esforço',
    progress: 'Seu ritmo',
    today: 'Hoje',
    week: 'Semana',
    weekOf: (from: string, to: string) => `${from} a ${to}`,
    behind: (time: string) => `Você está ${time} atrás do plano.`,
    onPlan: 'Você está em dia com o plano.',
    met: 'Plano da semana cumprido.',
    catchUp: (time: string, n: number) =>
      n === 1 ? `Falta ${time} no último dia de estudo da semana.` : `Para fechar a semana: ${time} por dia nos ${n} dias de estudo que restam.`,
    missed: (time: string) => `Não há mais dias de estudo nesta semana. Faltou ${time}.`,
    keepsMissing: 'Nas últimas 3 semanas você ficou abaixo de 90% do plano. Talvez ele esteja pesado demais.',
    adjust: 'Rever minhas horas',
    basis: 'Semanas passadas são comparadas com a disponibilidade atual, contando a partir do primeiro estudo.',
    of: (done: string, planned: string) => `${done} de ${planned}`,
    streak: 'Sequência',
    days: (n: number) => (n === 1 ? '1 dia' : `${n} dias`),
    exam: 'Prova',
    examIn: (n: number) => (n === 0 ? 'é hoje' : n === 1 ? 'amanhã' : `em ${n} dias`),
    review: 'Revisão',
    reviews: 'Revisões de hoje',
    none: 'Nenhuma revisão pendente.',
    late: (n: number) => (n === 1 ? '1 dia de atraso' : `${n} dias de atraso`),
    forToday: 'para hoje',
    all: 'Ver todas em Questões',
    more: (n: number) => `Mais ${n} em Controle de Questões`,
    backupTitle: 'Guarde uma cópia do seu histórico',
    neverBackedUp: 'Seus dados ficam só neste navegador. Se ele for limpo ou o aparelho se perder, o histórico se perde junto.',
    oldBackup: (date: string) => `Seu último backup é de ${date}. O que veio depois só existe neste navegador.`,
    backupButton: 'Exportar backup',
    later: 'Agora não',
    automatic: 'Fazer automaticamente',
    stuckTitle: 'O backup automático parou',
    autoPaused: (file: string) => `O navegador precisa da sua permissão para voltar a gravar em “${file}”.`,
    autoFailed: (file: string) => `Não foi possível gravar em “${file}”. Tente de novo ou troque o arquivo em Dados e backup.`,
    resume: 'Reativar',
  },
  {
    now: 'Now',
    study: 'Study now',
    continuing: 'Finish the block you left halfway.',
    nextInCycle: 'The next block of your cycle.',
    split: (minutes: number, sessions: number, each: string) => `${minutes}-min block: ${sessions} sessions of ${each}, with a break between them.`,
    splitLeft: (minutes: number, sessions: number) => `${minutes} min left in this block: take it in ${sessions} sessions, with a break between them.`,
    upTo: (minutes: number) => `up to ${minutes}`,
    questions: 'Questions a day',
    pace: (needed: string, current: string) => `${needed} until the exam; you do ${current}`,
    noTime: 'Enter your availability in Study Cycle to know how long each block lasts.',
    start: (minutes: number | null) => (minutes === null ? 'Start studying' : `Start ${minutes} min`),
    running: 'Session under way. Pause and save it on the timer bar.',
    paused: 'Session paused. Resume or save it on the timer bar.',
    done: 'Block finished. Save it on the timer bar to start the next one.',
    onBreak: (time: string) => `Break: ${time}`,
    skipBreak: 'Skip break',
    stale: 'There is a session from another day. Save or discard it on the timer bar to start.',
    other: 'Study something else',
    emptyTitle: 'Build your study cycle',
    empty: 'Enter your weekly hours and your subjects. This page then says what to study.',
    build: 'Build the cycle',
    effort: 'Effort',
    progress: 'Your pace',
    today: 'Today',
    week: 'Week',
    weekOf: (from: string, to: string) => `${from} to ${to}`,
    behind: (time: string) => `You are ${time} behind plan.`,
    onPlan: 'You are on plan.',
    met: 'This week’s plan is met.',
    catchUp: (time: string, n: number) =>
      n === 1 ? `${time} to go on the week’s last study day.` : `To finish the week: ${time} a day over the ${n} study days left.`,
    missed: (time: string) => `No study days left this week. You were ${time} short.`,
    keepsMissing: 'You were under 90% of the plan in each of the last 3 weeks. It may be too heavy.',
    adjust: 'Review my hours',
    basis: 'Past weeks are compared with your current availability, counting from your first study.',
    of: (done: string, planned: string) => `${done} of ${planned}`,
    streak: 'Streak',
    days: (n: number) => (n === 1 ? '1 day' : `${n} days`),
    exam: 'Exam',
    examIn: (n: number) => (n === 0 ? 'is today' : n === 1 ? 'tomorrow' : `in ${n} days`),
    review: 'Review',
    reviews: 'Today’s reviews',
    none: 'No reviews pending.',
    late: (n: number) => (n === 1 ? '1 day late' : `${n} days late`),
    forToday: 'due today',
    all: 'See all in Questions',
    more: (n: number) => `${n} more in Question Tracker`,
    backupTitle: 'Keep a copy of your history',
    neverBackedUp: 'Your data lives only in this browser. If it is cleared or the device is lost, your history goes with it.',
    oldBackup: (date: string) => `Your last backup is from ${date}. What came after exists only in this browser.`,
    backupButton: 'Export backup',
    later: 'Not now',
    automatic: 'Make it automatic',
    stuckTitle: 'Automatic backup stopped',
    autoPaused: (file: string) => `The browser needs your permission to write to “${file}” again.`,
    autoFailed: (file: string) => `Could not write to “${file}”. Try again or change the file in Data and backup.`,
    resume: 'Resume',
  },
);

/** A long backlog is worked a few at a time; the rest stays in the ledger. */
const SHOWN = 8;

const duration = (minutes: number) => formatHoursMinutes(minutes) ?? `${minutes} min`;

function Meter({ label, done, planned }: { label: string; done: number; planned: number }) {
  const text = planned > 0 ? msg.of(duration(done), duration(planned)) : duration(done);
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

function Verdict({ review }: { review: WeekReview }) {
  const { behind, left, daysLeft, keepsMissing } = review;
  return (
    <div class="space-y-1">
      <p class={`font-semibold ${behind > 0 ? 'text-warn' : 'text-ok'}`}>
        {left === 0 ? msg.met : behind > 0 ? msg.behind(duration(behind)) : msg.onPlan}
      </p>
      {left > 0 && (
        <p class="text-xs text-fg-2">
          {daysLeft > 0 ? msg.catchUp(duration(Math.ceil(left / daysLeft)), daysLeft) : msg.missed(duration(left))}
        </p>
      )}
      {keepsMissing && (
        <p class="text-xs text-fg-2">
          {msg.keepsMissing}{' '}
          <a class="underline" href="#ciclo">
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
}

export function Today({ title, state, questions, extra, items, onSetRound, onExport, choosing, onChoosing, onCompleteOnboarding }: Props) {
  const today = useToday();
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
  const gaps = state.config.review_gaps;
  const next = nextStudy(items, state.cursor);
  const reviews = dueReviews(questions, today, gaps);

  const studied = studiedDays(state.studyLog, today);
  const streak = currentStreak(studied, today, restDays(state.days));
  const week = weekDates(today).reduce((sum, date) => sum + (studied.get(date) ?? 0), 0);
  const review = weekReview(state.days, studied, today);
  const examIn = state.profile.exam_date === null ? null : daysBetween(today, state.profile.exam_date);
  const names = new Map(state.subjects.map((s) => [s.id, s.name]));
  const split = next?.minutes == null ? null : nextSession(next.minutes, state.config.ideal_max_minutes);
  const minutes = split && Math.min(split.minutes, MAX_ACTIVITY_MINUTES);
  const questionPace = state.profile.exam_date === null ? null : pace(questions, gaps, today, state.profile.exam_date, extra);

  return (
    <SidePanelLayout
      side={
        <section class={SIDE_PANEL} aria-labelledby="today-effort">
          <PanelHeader id="today-effort" eyebrow={msg.effort} title={msg.progress} />
          <div class="space-y-4 px-5 py-5 pinned:min-h-0 pinned:overflow-y-auto pinned:[scrollbar-width:thin]">
            {review && <Verdict review={review} />}
            <Meter label={msg.today} done={studied.get(today) ?? 0} planned={Math.round(hoursOn(state.days, today) * 60)} />
            <Meter label={msg.week} done={week} planned={review?.weeks[0].planned ?? Math.round(weeklyHours(state.days) * 60)} />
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
              {examIn !== null && examIn >= 0 && (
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
          open={wizard === 'open'}
          onClose={() => setWizard('closed')}
          onComplete={async (input) => {
            if (await onCompleteOnboarding(input)) location.hash = 'ciclo';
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
                <a class="btn-primary" href="#ciclo">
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
              <p class="mt-1 text-fg-2">{next.continuing ? msg.continuing : msg.nextInCycle}</p>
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
            </div>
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
                    startSession(next.item.subject.id, null, minutes);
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

      <section class="panel" aria-labelledby="today-reviews">
        <PanelHeader id="today-reviews" eyebrow={msg.review} title={msg.reviews}>
          <a class="btn" href="#questoes">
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
                    {ROUND_LABELS[index]} · {due === today ? msg.forToday : msg.late(daysBetween(due, today))}
                  </p>
                </div>
                <RoundCell topic={topic} index={index} today={today} gaps={gaps} onSave={(round) => onSetRound(topic.id, index, round)} />
              </li>
            ))}
          </ul>
        )}
        {reviews.length > SHOWN && <p class="border-t border-line px-5 py-3 text-xs text-fg-2">{msg.more(reviews.length - SHOWN)}</p>}
      </section>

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
