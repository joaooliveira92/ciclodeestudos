import { ChartColumn } from 'lucide-preact';
import { EmptyState } from './EmptyState';
import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import { AccuracyTarget, useTone } from '../state/target';
import type { Day, QuestionTopic, StudentProfile, StudyLogEntry, Subject } from '../db/types';
import { scoresByPoints, subjectRows } from '../domain/analytics';
import { isActive, weeklyHours } from '../domain/calc';
import { formatDate, formatDayMonth, formatMonth } from '../domain/date';
import { formatDecimal, formatMinutes } from '../domain/format';
import { addDays, formatAccuracy, reviewStatuses, score, SCORE_MODES, type ScoreMode } from '../domain/questions';
import { useScoreMode } from '../state/scoreMode';
import type { PracticeResult } from '../domain/practice';
import { bySubject, datedPasses, periodBySubject, periodRange, PERIODS, periodSummary, series, upcomingReviews, type Bucket, type Period } from '../domain/stats';
import { BarChart } from './BarChart';
import { DatePicker } from './DatePicker';
import { Field } from './Field';
import { PanelHeader } from './PanelHeader';
import { SubjectPicker } from './SubjectPicker';
import { SelectMenu } from './SelectMenu';
import { Diagnosis } from './stats/Diagnosis';
import { Pressure } from './stats/Pressure';
import { Verdict } from './stats/Verdict';
import { useToday } from '../state/useToday';
import { AccuracyTicker } from './shadcn-space/number-ticker/number-ticker-04';
import { SlidingNumber } from './SlidingNumber';
import { messages } from '../i18n/locale';
import en from '../locales/en-US/components/QuestionStats';
import pt from '../locales/pt-BR/components/QuestionStats';

const msg = messages(en, pt);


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
  /** The subjects in focus, from the address; none means all. */
  subjectIds: number[];
};

const focusOn = (ids: number[]) => {
  location.hash = ids.length ? `statistics/${ids.join(',')}` : 'statistics';
};

/** What was done in the chosen period. */
function PeriodPanel({ dated, undated, subjects, log, target, from, to }: {
  dated: Bucket[];
  undated: number;
  subjects: ReturnType<typeof periodBySubject>;
  log: StudyLogEntry[];
  target: number;
  from: string;
  to: string;
}) {
  const tone = useTone();
  const [mode, setMode] = useScoreMode();
  const [chosenUnit, setUnit] = useState<Unit>('day');
  const [cumulative, setCumulative] = useState(false);
  const minutes = log.reduce((sum, e) => (e.date >= from && e.date <= to ? sum + e.minutes : sum), 0);

  const summary = periodSummary(dated, from, to);
  const unit: Unit = summary.days > MAX_DAILY ? 'week' : chosenUnit;
  const buckets = summary.days > 0 ? series(dated, from, to, unit) : [];
  const studied = buckets.filter((b) => b.total > 0).reverse();
  const when = (date: string) => (unit === 'week' ? msg.weekOf(formatDate(date)) : formatDate(date));
  const months = summary.total > 0 ? series(dated, from, to, 'month') : [];
  const scoreLabel = mode === 'net' ? msg.netScore : msg.percent;
  const scored = (correct: number, total: number) => formatAccuracy(score(correct, total, mode));
  const most = subjects[0]?.total ?? 0;

  return (
    <section class="panel" aria-labelledby="stats-title">
      <PanelHeader id="stats-title" eyebrow={msg.stats} title={msg.inPeriod}>
        <SelectMenu
          class="field min-w-32"
          aria-label={msg.scoring}
          value={mode}
          options={SCORE_MODES.map((value) => ({ value, label: msg.modes[value] }))}
          onChange={(value) => setMode(value as ScoreMode)}
        />
      </PanelHeader>

      <div class="space-y-5 p-5">
        <dl class="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6" data-tiles>
          <Tile label={msg.studyTime}>{formatMinutes(minutes)}</Tile>
          <Tile label={msg.questions}>
            <SlidingNumber value={formatDecimal(summary.total)} />
          </Tile>
          <Tile label={msg.correct}>
            <SlidingNumber value={formatDecimal(summary.correct)} />
          </Tile>
          <Tile label={mode === 'net' ? msg.netScore : msg.accuracy}>
            <AccuracyTicker ratio={score(summary.correct, summary.total, mode)} />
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
          {mode === 'net' && ` ${msg.netRule}`}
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
                detail: `${msg.detail(when(b.date), b.total, b.correct)}${b.total ? ` (${scored(b.correct, b.total)})` : ''}`,
              }))}
            />
            <div class="max-h-72 overflow-auto rounded-lg border border-line">
              <table class="w-full text-[13px]" aria-label={msg.asTable}>
                <Head columns={[unit === 'day' ? msg.day : msg.week, msg.questions, msg.correct, scoreLabel]} />
                <tbody class="divide-y divide-line">
                  {studied.map((b) => (
                    <tr key={b.date}>
                      <td class="num px-2 sm:px-3 py-1.5">{formatDate(b.date)}</td>
                      <td class="num px-2 sm:px-3 py-1.5 text-right">{formatDecimal(b.total)}</td>
                      <td class="num px-2 sm:px-3 py-1.5 text-right">{formatDecimal(b.correct)}</td>
                      <td class={`num px-2 sm:px-3 py-1.5 text-right ${tone(score(b.correct, b.total, mode), target)}`}>
                        {scored(b.correct, b.total)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <h3 class="font-semibold">{msg.byMonth}</h3>
            <BarChart
              percent
              label={msg.byMonth}
              bars={months.map((m) => ({
                key: m.date,
                value: score(m.correct, m.total, mode) ?? 0,
                tick: formatMonth(m.date),
                detail: m.total ? `${msg.detail(formatMonth(m.date), m.total, m.correct)} (${scored(m.correct, m.total)})` : msg.noneIn(formatMonth(m.date)),
              }))}
            />

            <h3 class="font-semibold">{msg.bySubject}</h3>
            <div class="overflow-x-auto rounded-lg border border-line">
              <table class="w-full text-[13px]" aria-label={msg.bySubject}>
                <Head columns={[msg.subject, msg.questions, msg.correct, scoreLabel]} />
                <tbody class="divide-y divide-line">
                  {subjects.map((row) => (
                    <tr key={row.id}>
                      <th scope="row" class="w-full px-2 py-1.5 text-left font-medium break-words sm:px-3">
                        {row.name}
                        <div class="mt-1 h-1.5 rounded-full bg-(--series)" style={{ width: `${(row.total / most) * 100}%` }} aria-hidden="true" />
                      </th>
                      <td class="num px-2 sm:px-3 py-1.5 text-right">{formatDecimal(row.total)}</td>
                      <td class="num px-2 sm:px-3 py-1.5 text-right">{formatDecimal(row.correct)}</td>
                      <td class={`num px-2 sm:px-3 py-1.5 text-right ${tone(score(row.correct, row.total, mode), row.target ?? target)}`}>
                        {scored(row.correct, row.total)}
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

export function QuestionStats({ questions, subjects, gaps, target, days: week, profile, studyLog, extra, subjectIds }: Props) {
  const today = useToday();
  const [period, setPeriod] = useState<Period>('all');
  const [custom, setCustom] = useState({ from: addDays(today, -30), to: today });

  if (questions.length === 0 && studyLog.length === 0 && extra.length === 0) {
    return (
      <div class="panel">
        <EmptyState
          icon={ChartColumn}
          title={msg.emptyTitle}
          action={
            <a class="btn-primary" href="#questions">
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
  // An address left over from a deleted subject is ignored; with none left, everything shows.
  const focus = subjectIds.filter((id) => named.some((s) => s.id === id));
  const chosen = new Set<number | null>(focus);
  const topics = focus.length ? questions.filter((t) => chosen.has(t.subject_id)) : questions;
  const log = focus.length ? studyLog.filter((e) => chosen.has(e.subject_id)) : studyLog;
  const rows = subjectRows(subjects, questions, today, gaps, extra);
  const ownTarget = new Map(named.map((s) => [s.id, s.accuracy_target]));
  // A single subject in focus brings its own target to what is about it alone.
  const inFocus = (focus.length === 1 ? ownTarget.get(focus[0]) : null) ?? target;
  const byPoints = scoresByPoints(subjects);
  const subjectTotals = bySubject(subjects, questions, today, gaps, extra);

  const answered = focus.length ? extra.filter((r) => chosen.has(r.subjectId)) : extra;
  const { dated, undated } = datedPasses(topics, gaps, answered);
  const lateReviews = topics.flatMap((q) => reviewStatuses(q, today, gaps)).filter((s) => s === 'late').length;
  const upcoming = upcomingReviews(topics, today, 8, gaps);
  const reviews = gaps.length > 0;
  const [from, to] = periodRange(period, today, custom, [...dated, ...log].map((e) => e.date));
  const dayName = (i: number, date: string) => (i === 0 ? msg.today : i === 1 ? msg.tomorrow : formatDayMonth(date));

  return (
    <AccuracyTarget.Provider value={inFocus}>
      <div class="flex flex-wrap items-end gap-3" role="group" aria-label={msg.filters}>
        <Field label={msg.period}>
          <SelectMenu
            class="field min-w-44"
            value={period}
            options={PERIODS.map((value) => ({ value, label: msg.periods[value] }))}
            onChange={(value) => setPeriod(value as Period)}
          />
        </Field>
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
        {named.length > 0 && (
          <SubjectPicker value={focus} choices={subjectTotals.flatMap((r) => (r.id === null ? [] : [{ id: r.id, name: r.name }]))} onChange={focusOn} />
        )}
      </div>
      <PeriodPanel dated={dated} undated={undated} subjects={periodBySubject(subjects, topics, gaps, answered, from, to)} log={log} target={inFocus} from={from} to={to} />
      <p class="text-xs text-fg-2">{msg.standing}</p>
      <Verdict rows={rows} byPoints={byPoints} target={target} focus={focus} onFocus={focusOn} />
      <Diagnosis rows={rows} topics={topics} byPoints={byPoints} target={target} focusTarget={inFocus} focus={focus} onFocus={focusOn} today={today} gaps={gaps} />
      <Pressure
        topics={topics}
        today={today}
        gaps={gaps}
        examDate={profile.exam_date}
        log={log}
        extra={answered}
        planned={focus.length ? null : weeklyHours(week)}
      />

      {reviews && (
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
      )}
    </AccuracyTarget.Provider>
  );
}
