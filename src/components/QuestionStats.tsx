import { useState } from 'preact/hooks';
import type { QuestionTopic, Subject } from '../db/types';
import { formatDate, todayInSaoPaulo } from '../domain/date';
import { formatDecimal } from '../domain/format';
import { accuracy, accuracyTone, addDays, formatAccuracy, reviewStatuses } from '../domain/questions';
import { bySubject, datedPasses, periodSummary, series, upcomingReviews } from '../domain/stats';
import type { Bar } from './BarChart';
import { Field } from './Field';
import { PanelHeader } from './PanelHeader';
import { lazy } from '../lazy';

// Recharts is by far the largest part of this page, and the rest of Execução has no use for it.
const BarChart = lazy<{ bars: Bar[]; label: string }>(
  () => import('./BarChart').then((m) => m.BarChart),
  <div class="h-48" />,
);

type Period = '30' | '90' | 'all' | 'custom';
type Unit = 'day' | 'week';

/** Past this many days, daily columns get too thin to read. */
const MAX_DAILY = 120;
/** The oldest date any field accepts, as in `commitDate`. */
const MIN_DATE = '1900-01-01';

const shortDate = (iso: string) => formatDate(iso).slice(0, 5);
const whole = (n: number) => formatDecimal(Math.round(n * 10) / 10);

const Tile = ({ label, value, tone = '' }: { label: string; value: string; tone?: string }) => (
  <div class="rounded-lg border border-line px-4 py-3">
    <dt class="text-xs text-fg-2">{label}</dt>
    <dd class={`mt-1 text-2xl font-semibold ${tone}`}>{value}</dd>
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

type Props = { questions: QuestionTopic[]; subjects: Subject[]; gaps: number[] };

export function QuestionStats({ questions, subjects, gaps }: Props) {
  const today = todayInSaoPaulo();
  const [period, setPeriod] = useState<Period>('30');
  const [custom, setCustom] = useState({ from: addDays(today, -30), to: today });
  const [chosenUnit, setUnit] = useState<Unit>('day');

  if (questions.length === 0) {
    return (
      <p class="panel px-5 py-10 text-center text-fg-3">
        Sem dados ainda.{' '}
        <a class="text-fg underline" href="#questoes">
          Cadastre no Controle de Questões
        </a>
        .
      </p>
    );
  }

  const { dated, undated } = datedPasses(questions, gaps);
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

  const lateReviews = questions.flatMap((q) => reviewStatuses(q, today, gaps)).filter((s) => s === 'late').length;
  const upcoming = upcomingReviews(questions, today, 8, gaps);
  const dayName = (i: number, date: string) => (i === 0 ? 'Hoje' : i === 1 ? 'Amanhã' : shortDate(date));

  return (
    <>
      <section class="panel" aria-labelledby="stats-title">
        <PanelHeader id="stats-title" eyebrow="Estatísticas" title="Questões no período">
          <div class="flex flex-wrap items-end gap-2">
            <select class="field" aria-label="Período" value={period} onChange={(e) => setPeriod(e.currentTarget.value as Period)}>
              <option value="30">Últimos 30 dias</option>
              <option value="90">Últimos 90 dias</option>
              <option value="all">Desde o início</option>
              <option value="custom">Escolher datas</option>
            </select>
            {period === 'custom' &&
              (['from', 'to'] as const).map((key) => (
                <Field key={key} label={key === 'from' ? 'De' : 'Até'}>
                  <input
                    type="date"
                    class="field"
                    min={MIN_DATE}
                    value={custom[key]}
                    // Typing a year passes through 0002 and 0020, which would draw centuries of empty columns.
                    onChange={(e) => e.currentTarget.value >= MIN_DATE && setCustom({ ...custom, [key]: e.currentTarget.value })}
                  />
                </Field>
              ))}
          </div>
        </PanelHeader>

        <div class="space-y-5 p-5">
          <dl class="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5" data-tiles>
            <Tile label="Questões" value={formatDecimal(summary.total)} />
            <Tile label="Acertos" value={formatDecimal(summary.correct)} />
            <Tile label="% de acerto" value={formatAccuracy(summary.accuracy)} tone={accuracyTone(summary.accuracy)} />
            <Tile label="Questões por dia" value={whole(summary.perDay)} />
            <Tile label="Questões por semana" value={whole(summary.perWeek)} />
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
                <div class="flex gap-1" role="group" aria-label="Agrupar por">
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
                        <td class={`num px-2 sm:px-3 py-1.5 text-right ${accuracyTone(accuracy(b.correct, b.total))}`}>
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
            {lateReviews} {lateReviews === 1 ? 'revisão atrasada' : 'revisões atrasadas'}
          </p>
        </PanelHeader>
        <dl class="grid grid-cols-4 gap-2 p-5 md:grid-cols-8" data-upcoming>
          {upcoming.map(({ date, count }, i) => (
            <div key={date} class="rounded-md border border-line px-3 py-2 text-center">
              <dt class="text-[11px] text-fg-2">{dayName(i, date)}</dt>
              <dd class={`num mt-1 text-lg ${count ? 'text-fg' : 'text-fg-3'}`}>{count}</dd>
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
                <tr key={row.id ?? 'none'}>
                  <th scope="row" class="px-3 py-2 text-left font-medium">
                    {row.id === null ? (
                      row.name
                    ) : (
                      <a class="hover:underline" href={`#questoes/${row.id}`}>
                        {row.name}
                      </a>
                    )}
                  </th>
                  <td class="num px-3 py-2 text-right">{row.topics}</td>
                  <td class="num px-3 py-2 text-right">{row.studied}</td>
                  <td class={`num px-3 py-2 text-right ${row.late ? 'text-danger' : ''}`}>{row.late}</td>
                  <td class="num px-3 py-2 text-right">{formatDecimal(row.total)}</td>
                  <td class="num px-3 py-2 text-right">{formatDecimal(row.correct)}</td>
                  <td class={`num px-3 py-2 text-right ${accuracyTone(row.accuracy)}`}>{formatAccuracy(row.accuracy)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
