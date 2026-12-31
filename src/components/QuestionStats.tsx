import { SubjectMark } from './SubjectMark';
import { ChartColumn } from 'lucide-preact';
import { EmptyState } from './EmptyState';
import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import { AccuracyTarget, useTone } from '../state/target';
import type { Day, QuestionTopic, StudentProfile, StudyLogEntry, Subject } from '../db/types';
import { scoresByPoints, subjectRows } from '../domain/analytics';
import { isActive, weeklyHours } from '../domain/calc';
import { formatDate } from '../domain/date';
import { formatDecimal } from '../domain/format';
import { accuracy, addDays, formatAccuracy, reviewStatuses } from '../domain/questions';
import { bySubject, datedPasses, periodSummary, series, upcomingReviews } from '../domain/stats';
import { BarChart } from './BarChart';
import { DatePicker } from './DatePicker';
import { Field } from './Field';
import { PanelHeader } from './PanelHeader';
import { SelectMenu } from './SelectMenu';
import { Diagnosis } from './stats/Diagnosis';
import { Pressure } from './stats/Pressure';
import { Verdict } from './stats/Verdict';
import { useToday } from '../state/useToday';
import { AccuracyTicker } from './shadcn-space/number-ticker/number-ticker-04';
import { SlidingNumber } from './SlidingNumber';


type Period = '30' | '90' | 'all' | 'custom';
type Unit = 'day' | 'week';

/** Past this many days, daily columns get too thin to read. */
const MAX_DAILY = 120;

const shortDate = (iso: string) => formatDate(iso).slice(0, 5);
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
  /** The subject in focus, from the address. */
  subjectId: number | null;
};

const focusOn = (id: number | null) => {
  location.hash = id === null ? 'estatisticas' : `estatisticas/${id}`;
};

export function QuestionStats({ questions, subjects, gaps, target, days: week, profile, studyLog, subjectId }: Props) {
  const tone = useTone();
  const today = useToday();
  const [period, setPeriod] = useState<Period>('30');
  const [custom, setCustom] = useState({ from: addDays(today, -30), to: today });
  const [chosenUnit, setUnit] = useState<Unit>('day');
  const [cumulative, setCumulative] = useState(false);

  if (questions.length === 0 && studyLog.length === 0) {
    return (
      <div class="panel">
        <EmptyState
          icon={ChartColumn}
          title="Sem dados ainda"
          action={
            <a class="btn-primary" href="#questoes">
              Cadastrar no Controle de Questões
            </a>
          }
        >
          As estatísticas saem das questões e das horas que você registra.
        </EmptyState>
      </div>
    );
  }

  const named = subjects.filter(isActive);
  // An address left over from a deleted subject shows everything.
  const focus = named.some((s) => s.id === subjectId) ? subjectId : null;
  const topics = focus === null ? questions : questions.filter((t) => t.subject_id === focus);
  const log = focus === null ? studyLog : studyLog.filter((e) => e.subject_id === focus);
  const rows = subjectRows(subjects, questions, today, gaps);
  const ownTarget = new Map(named.map((s) => [s.id, s.accuracy_target]));
  // The subject in focus brings its own target to what is about it alone.
  const inFocus = ownTarget.get(focus!) ?? target;
  const byPoints = scoresByPoints(subjects);

  const { dated, undated } = datedPasses(topics, gaps);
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
  const when = (date: string) => (unit === 'week' ? `Semana de ${formatDate(date)}` : formatDate(date));

  const lateReviews = topics.flatMap((q) => reviewStatuses(q, today, gaps)).filter((s) => s === 'late').length;
  const upcoming = upcomingReviews(topics, today, 8, gaps);
  const dayName = (i: number, date: string) => (i === 0 ? 'Hoje' : i === 1 ? 'Amanhã' : shortDate(date));

  return (
    <AccuracyTarget.Provider value={inFocus}>
      {named.length > 0 && (
        <div class="flex flex-wrap gap-1.5" role="group" aria-label="Matéria em foco">
          {[{ id: null, name: 'Todas' }, ...named].map((s) => (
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
        planned={focus === null ? weeklyHours(week) : null}
      />

      <section class="panel" aria-labelledby="stats-title">
        <PanelHeader id="stats-title" eyebrow="Estatísticas" title="Questões no período">
          <div class="flex flex-wrap items-end gap-2">
            <SelectMenu
              class="field"
              aria-label="Período"
              value={period}
              options={[
                { value: '30', label: 'Últimos 30 dias' },
                { value: '90', label: 'Últimos 90 dias' },
                { value: 'all', label: 'Desde o início' },
                { value: 'custom', label: 'Escolher datas' },
              ]}
              onChange={(value) => setPeriod(value as Period)}
            />
            {period === 'custom' &&
              (['from', 'to'] as const).map((key) => (
                <Field key={key} label={key === 'from' ? 'De' : 'Até'}>
                  <DatePicker
                    label={key === 'from' ? 'De' : 'Até'}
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
            <Tile label="Questões">
              <SlidingNumber value={formatDecimal(summary.total)} />
            </Tile>
            <Tile label="Acertos">
              <SlidingNumber value={formatDecimal(summary.correct)} />
            </Tile>
            <Tile label="% de acerto">
              <AccuracyTicker ratio={summary.accuracy} />
            </Tile>
            <Tile label="Questões por dia">
              <SlidingNumber value={whole(summary.perDay)} />
            </Tile>
            <Tile label="Questões por semana">
              <SlidingNumber value={whole(summary.perWeek)} />
            </Tile>
          </dl>
          <p class="text-xs text-fg-2">
            {summary.days > 0
              ? `${formatDate(from)} a ${formatDate(to)}: ${summary.daysStudied} de ${summary.days} dias com questões.`
              : 'A data inicial é depois da final.'}
            {undated > 0 && ` ${formatDecimal(undated)} questões sem data de estudo ficam de fora.`}
          </p>

          {summary.total === 0 ? (
            <p class="py-8 text-center text-fg-3">Nenhuma questão datada neste período.</p>
          ) : (
            <>
              <div class="flex items-center justify-between gap-3">
                <h3 class="font-semibold">Questões por {unit === 'day' ? 'dia' : 'semana'}</h3>
                <div class="flex flex-wrap justify-end gap-1" role="group" aria-label="Agrupar por">
                  <button
                    type="button"
                    class={`btn mr-2 ${cumulative ? 'border-line-strong! bg-surface text-fg!' : ''}`}
                    aria-pressed={cumulative}
                    onClick={() => setCumulative(!cumulative)}
                  >
                    Acumulado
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
                      {value === 'day' ? 'Dia' : 'Semana'}
                    </button>
                  ))}
                </div>
              </div>
              <BarChart
                cumulative={cumulative}
                label={`Questões por ${unit === 'day' ? 'dia' : 'semana'}`}
                bars={buckets.map((b) => ({
                  key: b.date,
                  value: b.total,
                  tick: shortDate(b.date),
                  detail: `${when(b.date)}: ${b.total} questões, ${b.correct} acertos${b.total ? ` (${formatAccuracy(accuracy(b.correct, b.total))})` : ''}`,
                }))}
              />
              <div class="max-h-72 overflow-auto rounded-lg border border-line">
                <table class="w-full text-[13px]" aria-label="Questões em tabela">
                  <Head columns={[unit === 'day' ? 'Dia' : 'Semana', 'Questões', 'Acertos', '% acerto']} />
                  <tbody class="divide-y divide-line">
                    {studied.map((b) => (
                      <tr key={b.date}>
                        <td class="num px-2 sm:px-3 py-1.5">{formatDate(b.date)}</td>
                        <td class="num px-2 sm:px-3 py-1.5 text-right">{formatDecimal(b.total)}</td>
                        <td class="num px-2 sm:px-3 py-1.5 text-right">{formatDecimal(b.correct)}</td>
                        <td class={`num px-2 sm:px-3 py-1.5 text-right ${tone(accuracy(b.correct, b.total), inFocus)}`}>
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

      <section class="panel" aria-labelledby="upcoming-title">
        <PanelHeader id="upcoming-title" eyebrow="Revisões" title="Próximos dias">
          <p class={`text-[13px] ${lateReviews ? 'text-danger' : 'text-fg-2'}`}>
            <SlidingNumber value={lateReviews} /> {lateReviews === 1 ? 'revisão atrasada' : 'revisões atrasadas'}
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

      <section class="panel" aria-labelledby="areas-title">
        <PanelHeader id="areas-title" eyebrow="Ciclo Pré" title="Por disciplina" />
        <div class="overflow-x-auto">
          <table class="w-full min-w-[36rem] text-[13px]" data-areas>
            <Head columns={['Disciplina', 'Assuntos', 'Estudados', 'Com atraso', 'Questões', 'Acertos', '% acerto']} />
            <tbody class="divide-y divide-line">
              {bySubject(subjects, questions, today, gaps).map((row) => (
                <tr key={row.id ?? 'none'} class={focus !== null && row.id === focus ? 'bg-surface' : ''}>
                  <th scope="row" class="px-3 py-2 text-left font-medium">
                    {row.id === null ? (
                      row.name
                    ) : (
                      <a class="hover:underline" href={`#questoes/${row.id}`}>
                        <SubjectMark id={row.id} class="mr-2" />
                        {row.name}
                      </a>
                    )}
                  </th>
                  <td class="num px-3 py-2 text-right"><SlidingNumber value={row.topics} /></td>
                  <td class="num px-3 py-2 text-right"><SlidingNumber value={row.studied} /></td>
                  <td class={`num px-3 py-2 text-right ${row.late ? 'text-danger' : ''}`}><SlidingNumber value={row.late} /></td>
                  <td class="num px-3 py-2 text-right"><SlidingNumber value={formatDecimal(row.total)} /></td>
                  <td class="num px-3 py-2 text-right"><SlidingNumber value={formatDecimal(row.correct)} /></td>
                  <td class={`num px-3 py-2 text-right ${tone(row.accuracy, ownTarget.get(row.id!) ?? target)}`}><SlidingNumber value={formatAccuracy(row.accuracy)} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </AccuracyTarget.Provider>
  );
}
