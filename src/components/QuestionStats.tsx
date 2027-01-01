import { SubjectMark } from './SubjectMark';
import { ChartColumn } from 'lucide-preact';
import { EmptyState } from './EmptyState';
import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import { AccuracyTarget, useTone } from '../state/target';
import type { Day, QuestionTopic, StudentProfile, StudyLogEntry, Subject } from '../db/types';
import { scoresByPoints, subjectRows } from '../domain/analytics';
import { isActive, weeklyHours } from '../domain/calc';
import { formatDate, formatDayMonth } from '../domain/date';
import { formatDecimal } from '../domain/format';
import { accuracy, addDays, formatAccuracy, reviewStatuses } from '../domain/questions';
import type { PracticeResult } from '../domain/practice';
import { bySubject, datedPasses, periodSummary, series, upcomingReviews, type Bucket } from '../domain/stats';
import { BarChart } from './BarChart';
import { DatePicker } from './DatePicker';
import { Field } from './Field';
import { PanelHeader } from './PanelHeader';
import { SelectMenu } from './SelectMenu';
import { Diagnosis } from './stats/Diagnosis';
import { Pressure } from './stats/Pressure';
import { Verdict } from './stats/Verdict';
import { SubjectRanking } from './SubjectRanking';
import { useToday } from '../state/useToday';
import { AccuracyTicker } from './shadcn-space/number-ticker/number-ticker-04';
import { SlidingNumber } from './SlidingNumber';
import { common } from '../i18n/common';
import { messages } from '../i18n/locale';

const msg = messages(
  {
    emptyTitle: 'Sem dados ainda',
    emptyAction: 'Cadastrar no Controle de Questões',
    emptyText: 'As estatísticas saem das questões e das horas que você registra.',
    weekOf: (date: string) => `Semana de ${date}`,
    today: 'Hoje',
    tomorrow: 'Amanhã',
    focusLabel: 'Disciplina em foco',
    stats: 'Estatísticas',
    inPeriod: 'Questões no período',
    period: 'Período',
    last30: 'Últimos 30 dias',
    last90: 'Últimos 90 dias',
    fromStart: 'Desde o início',
    pick: 'Escolher datas',
    from: 'De',
    to: 'Até',
    questions: 'Questões',
    correct: 'Acertos',
    accuracy: '% de acerto',
    perDay: 'Questões por dia',
    perWeek: 'Questões por semana',
    summary: (from: string, to: string, studied: number, days: number) => `${from} a ${to}: ${studied} de ${days} dias com questões.`,
    inverted: 'A data inicial é depois da final.',
    undated: (n: string) => `${n} questões sem data de estudo ficam de fora.`,
    nothing: 'Nenhuma questão datada neste período.',
    groupBy: 'Agrupar por',
    cumulative: 'Acumulado',
    day: 'Dia',
    week: 'Semana',
    detail: (when: string, total: number, correct: number) => `${when}: ${total} questões, ${correct} acertos`,
    asTable: 'Questões em tabela',
    percent: '% acerto',
    reviews: 'Revisões',
    nextDays: 'Próximos dias',
    lateOne: 'revisão atrasada',
    lateMany: 'revisões atrasadas',
  },
  {
    emptyTitle: 'No data yet',
    emptyAction: 'Add them in the Question Tracker',
    emptyText: 'Statistics come from the questions and the hours you log.',
    weekOf: (date: string) => `Week of ${date}`,
    today: 'Today',
    tomorrow: 'Tomorrow',
    focusLabel: 'Subject in focus',
    stats: 'Statistics',
    inPeriod: 'Questions in the period',
    period: 'Period',
    last30: 'Last 30 days',
    last90: 'Last 90 days',
    fromStart: 'Since the start',
    pick: 'Choose dates',
    from: 'From',
    to: 'To',
    questions: 'Questions',
    correct: 'Correct',
    accuracy: '% correct',
    perDay: 'Questions per day',
    perWeek: 'Questions per week',
    summary: (from: string, to: string, studied: number, days: number) => `${from} to ${to}: questions on ${studied} of ${days} days.`,
    inverted: 'The start date is after the end date.',
    undated: (n: string) => `${n} questions without a study date are left out.`,
    nothing: 'No dated questions in this period.',
    groupBy: 'Group by',
    cumulative: 'Cumulative',
    day: 'Day',
    week: 'Week',
    detail: (when: string, total: number, correct: number) => `${when}: ${total} questions, ${correct} correct`,
    asTable: 'Questions as a table',
    percent: '% correct',
    reviews: 'Reviews',
    nextDays: 'Coming days',
    lateOne: 'late review',
    lateMany: 'late reviews',
  },
);


type Period = '30' | '90' | 'all' | 'custom';
type Unit = 'day' | 'week';

/** Past this many days, daily columns get too thin to read. */
const MAX_DAILY = 120;

const whole = (n: number) => formatDecimal(Math.round(n * 10) / 10);

const Tile = ({ label, children }: { label: string; children: ComponentChildren }) => (
  <div class="rounded-lg border border-line px-4 py-3">
    <dt class="text-xs text-fg-2">{label}</dt>
    <dd class="mt-1 text-2xl font-semibold">{children}</dd>
  </div>
);

const Head = ({ columns }: { columns: string[] }) => (
  <thead>
    <tr class="border-b border-line text-[11px] text-fg-3">
      {columns.map((column, i) => (
        <th key={column} scope="col" class={`px-2 py-2 font-medium sm:px-3 ${i ? 'text-right' : 'text-left'}`}>
          {column}
        </th>
      ))}
    </tr>
  </thead>
);

type Props = {
  questions: QuestionTopic[];
  subjects: Subject[];
  gaps: number[];
  target: number;
  days: Day[];
  profile: StudentProfile;
  studyLog: StudyLogEntry[];
  /** Questions answered outside the ledger's passes. */
  extra: PracticeResult[];
  /** The subject in focus, from the address. */
  subjectId: number | null;
};

const focusOn = (id: number | null) => {
  location.hash = id === null ? 'estatisticas' : `estatisticas/${id}`;
};

/**
 * The questions of a chosen period. The choice lives here, so that changing it leaves the other
 * charts of the page alone.
 */
function PeriodPanel({ dated, undated, target }: { dated: Bucket[]; undated: number; target: number }) {
  const tone = useTone();
  const today = useToday();
  const [period, setPeriod] = useState<Period>('30');
  const [custom, setCustom] = useState({ from: addDays(today, -30), to: today });
  const [chosenUnit, setUnit] = useState<Unit>('day');
  const [cumulative, setCumulative] = useState(false);
  const days = dated.map((p) => p.date).sort();
  const [from, to] =
    period === 'custom'
      ? [custom.from, custom.to]
      : period === 'all'
        ? [days[0] ?? today, days.at(-1)! > today ? days.at(-1)! : today]
        : // Today and the days before it, counted as the spreadsheet does.
          [addDays(today, -Number(period)), today];

  const summary = periodSummary(dated, from, to);
  const unit: Unit = summary.days > MAX_DAILY ? 'week' : chosenUnit;
  const buckets = summary.days > 0 ? series(dated, from, to, unit) : [];
  const studied = buckets.filter((b) => b.total > 0).reverse();
  const when = (date: string) => (unit === 'week' ? msg.weekOf(formatDate(date)) : formatDate(date));

  return (
    <section class="panel" aria-labelledby="stats-title">
      <PanelHeader id="stats-title" eyebrow={msg.stats} title={msg.inPeriod}>
        <div class="flex flex-wrap items-end gap-2">
          <SelectMenu
            class="field"
            aria-label={msg.period}
            value={period}
            options={[
              { value: '30', label: msg.last30 },
              { value: '90', label: msg.last90 },
              { value: 'all', label: msg.fromStart },
              { value: 'custom', label: msg.pick },
            ]}
            onChange={(value) => setPeriod(value as Period)}
          />
          {period === 'custom' &&
            (['from', 'to'] as const).map((key) => (
              <Field key={key} label={key === 'from' ? msg.from : msg.to}>
                <DatePicker
                  label={key === 'from' ? msg.from : msg.to}
                  class="field"
                  clearable={false}
                  value={custom[key]}
                  onChange={(date) => date && setCustom({ ...custom, [key]: date })}
                />
              </Field>
            ))}
        </div>
      </PanelHeader>

      <div class="space-y-5 p-5">
        <dl class="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5" data-tiles>
          <Tile label={msg.questions}>
            <SlidingNumber value={formatDecimal(summary.total)} />
          </Tile>
          <Tile label={msg.correct}>
            <SlidingNumber value={formatDecimal(summary.correct)} />
          </Tile>
          <Tile label={msg.accuracy}>
            <AccuracyTicker ratio={summary.accuracy} />
          </Tile>
          <Tile label={msg.perDay}>
            <SlidingNumber value={whole(summary.perDay)} />
          </Tile>
          <Tile label={msg.perWeek}>
            <SlidingNumber value={whole(summary.perWeek)} />
          </Tile>
        </dl>
        <p class="text-xs text-fg-2">
          {summary.days > 0
            ? msg.summary(formatDate(from), formatDate(to), summary.daysStudied, summary.days)
            : msg.inverted}
          {undated > 0 && ` ${msg.undated(formatDecimal(undated))}`}
        </p>

        {summary.total === 0 ? (
          <p class="py-8 text-center text-fg-3">{msg.nothing}</p>
        ) : (
          <>
            <div class="flex items-center justify-between gap-3">
              <h3 class="font-semibold">{unit === 'day' ? msg.perDay : msg.perWeek}</h3>
              <div class="flex flex-wrap justify-end gap-1" role="group" aria-label={msg.groupBy}>
                <button
                  type="button"
                  class={`btn mr-2 ${cumulative ? 'border-line-strong! bg-surface text-fg!' : ''}`}
                  aria-pressed={cumulative}
                  onClick={() => setCumulative(!cumulative)}
                >
                  {msg.cumulative}
                </button>
                {(['day', 'week'] as const).map((value) => (
                  <button
                    key={value}
                    type="button"
                    class={`btn ${unit === value ? 'border-line-strong! bg-surface text-fg!' : ''}`}
                    aria-pressed={unit === value}
                    disabled={value === 'day' && summary.days > MAX_DAILY}
                    onClick={() => setUnit(value)}
                  >
                    {value === 'day' ? msg.day : msg.week}
                  </button>
                ))}
              </div>
            </div>
            <BarChart
              cumulative={cumulative}
              label={unit === 'day' ? msg.perDay : msg.perWeek}
              bars={buckets.map((b) => ({
                key: b.date,
                value: b.total,
                tick: formatDayMonth(b.date),
                detail: `${msg.detail(when(b.date), b.total, b.correct)}${b.total ? ` (${formatAccuracy(accuracy(b.correct, b.total))})` : ''}`,
              }))}
            />
            <div class="max-h-72 overflow-auto rounded-lg border border-line">
              <table class="w-full text-[13px]" aria-label={msg.asTable}>
                <Head columns={[unit === 'day' ? msg.day : msg.week, msg.questions, msg.correct, msg.percent]} />
                <tbody class="divide-y divide-line">
                  {studied.map((b) => (
                    <tr key={b.date}>
                      <td class="num px-2 sm:px-3 py-1.5">{formatDate(b.date)}</td>
                      <td class="num px-2 sm:px-3 py-1.5 text-right">{formatDecimal(b.total)}</td>
                      <td class="num px-2 sm:px-3 py-1.5 text-right">{formatDecimal(b.correct)}</td>
                      <td class={`num px-2 sm:px-3 py-1.5 text-right ${tone(accuracy(b.correct, b.total), target)}`}>
                        {formatAccuracy(accuracy(b.correct, b.total))}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </section>
  );
}

export function QuestionStats({ questions, subjects, gaps, target, days: week, profile, studyLog, extra, subjectId }: Props) {
  const today = useToday();

  if (questions.length === 0 && studyLog.length === 0 && extra.length === 0) {
    return (
      <div class="panel">
        <EmptyState
          icon={ChartColumn}
          title={msg.emptyTitle}
          action={
            <a class="btn-primary" href="#questoes">
              {msg.emptyAction}
            </a>
          }
        >
          {msg.emptyText}
        </EmptyState>
      </div>
    );
  }

  const named = subjects.filter(isActive);
  // An address left over from a deleted subject shows everything.
  const focus = named.some((s) => s.id === subjectId) ? subjectId : null;
  const topics = focus === null ? questions : questions.filter((t) => t.subject_id === focus);
  const log = focus === null ? studyLog : studyLog.filter((e) => e.subject_id === focus);
  const rows = subjectRows(subjects, questions, today, gaps, extra);
  const ownTarget = new Map(named.map((s) => [s.id, s.accuracy_target]));
  // The subject in focus brings its own target to what is about it alone.
  const inFocus = ownTarget.get(focus!) ?? target;
  const byPoints = scoresByPoints(subjects);

  const answered = focus === null ? extra : extra.filter((r) => r.subjectId === focus);
  const { dated, undated } = datedPasses(topics, gaps, answered);
  const lateReviews = topics.flatMap((q) => reviewStatuses(q, today, gaps)).filter((s) => s === 'late').length;
  const upcoming = upcomingReviews(topics, today, 8, gaps);
  const dayName = (i: number, date: string) => (i === 0 ? msg.today : i === 1 ? msg.tomorrow : formatDayMonth(date));

  return (
    <AccuracyTarget.Provider value={inFocus}>
      {named.length > 0 && (
        <div class="flex flex-wrap gap-1.5" role="group" aria-label={msg.focusLabel}>
          {[{ id: null, name: common.all }, ...named].map((s) => (
            <button
              key={s.id ?? 'all'}
              type="button"
              class={`btn ${focus === s.id ? 'border-series! bg-surface text-fg!' : ''}`}
              aria-pressed={focus === s.id}
              onClick={() => focusOn(s.id)}
            >
              {s.id !== null && <SubjectMark id={s.id} />}
              {s.name}
            </button>
          ))}
        </div>
      )}
      <Verdict rows={rows} byPoints={byPoints} target={target} focus={focus} onFocus={focusOn} />
      <Diagnosis rows={rows} topics={topics} byPoints={byPoints} target={target} focusTarget={inFocus} focus={focus} onFocus={focusOn} today={today} gaps={gaps} />
      <Pressure
        topics={topics}
        today={today}
        gaps={gaps}
        examDate={profile.exam_date}
        log={log}
        extra={answered}
        planned={focus === null ? weeklyHours(week) : null}
      />

      <PeriodPanel dated={dated} undated={undated} target={inFocus} />

      <section class="panel" aria-labelledby="upcoming-title">
        <PanelHeader id="upcoming-title" eyebrow={msg.reviews} title={msg.nextDays}>
          <p class={`text-[13px] ${lateReviews ? 'text-danger' : 'text-fg-2'}`}>
            <SlidingNumber value={lateReviews} /> {lateReviews === 1 ? msg.lateOne : msg.lateMany}
          </p>
        </PanelHeader>
        <dl class="grid grid-cols-4 gap-2 p-5 md:grid-cols-8" data-upcoming>
          {upcoming.map(({ date, count }, i) => (
            <div key={date} class="rounded-md border border-line px-3 py-2 text-center">
              <dt class="text-[11px] text-fg-2">{dayName(i, date)}</dt>
              <dd class={`num mt-1 text-lg ${count ? 'text-fg' : 'text-fg-3'}`}><SlidingNumber value={count} /></dd>
            </div>
          ))}
        </dl>
      </section>

      <SubjectRanking rows={bySubject(subjects, questions, today, gaps, extra)} focus={focus} targetOf={(id) => ownTarget.get(id!) ?? target} />
    </AccuracyTarget.Provider>
  );
}
