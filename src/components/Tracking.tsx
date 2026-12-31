import { SubjectColors, SubjectMark } from './SubjectMark';
import { ChartColumnStacked } from 'lucide-preact';
import { useContext, useState } from 'preact/hooks';
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from 'recharts';
import type { StudyLogEntry, Subject } from '../db/types';
import { formatDate } from '../domain/date';
import { formatDecimal, formatHoursMinutes } from '../domain/format';
import { addDays } from '../domain/questions';
import { chartSlots } from '../domain/subjectColor';
import { coloured, studyTime, timeline, type Unit } from '../domain/tracking';
import { useToday } from '../state/useToday';
import { DatePicker } from './DatePicker';
import { EmptyState } from './EmptyState';
import { Field } from './Field';
import { PanelHeader } from './PanelHeader';
import { ChartCard, focusable, Legend, Tip, tipOf } from './stats/kit';
import { ChartContainer, ChartTooltip } from './ui/chart';

type Range = '7' | '30' | '90' | 'all' | 'custom';

/** Past this many days, daily columns get too thin to read; past five times it, weekly ones do. */
const MAX_DAILY = 120;

const UNITS: [unit: Unit, label: string, per: string][] = [
  ['day', 'Dia', 'dia'],
  ['week', 'Semana', 'semana'],
  ['month', 'Mês', 'mês'],
];

/** Steps of the hour axis, in minutes. */
const STEPS = [15, 30, 60, 120, 180, 300, 600, 1200, 3000, 6000, 12000, 30000];

/** At most five round ticks from zero past `max`. */
function ticksTo(max: number) {
  const step = STEPS.find((s) => max <= s * 4) ?? Math.ceil(max / 240) * 60;
  return Array.from({ length: Math.max(1, Math.ceil(max / step)) + 1 }, (_, i) => i * step);
}

const time = (minutes: number) => formatHoursMinutes(minutes) ?? `${minutes} min`;
const hours = (minutes: number) => (minutes && minutes < 60 ? `${minutes}min` : `${formatDecimal(minutes / 60)}h`);

interface Datum {
  date: string;
  total: number;
  [series: string]: string | number;
}

export function Tracking({ subjects, studyLog }: { subjects: Subject[]; studyLog: StudyLogEntry[] }) {
  const today = useToday();
  const colors = useContext(SubjectColors);
  const [range, setRange] = useState<Range>('30');
  const [custom, setCustom] = useState({ from: addDays(today, -29), to: today });
  const [chosenUnit, setUnit] = useState<Unit>('day');

  if (studyLog.length === 0) {
    return (
      <div class="panel">
        <EmptyState icon={ChartColumnStacked} title="Sem tempo registrado" action={<a class="btn-primary" href="#nova-atividade">Registrar atividade</a>}>
          Os gráficos saem do tempo que você registra.
        </EmptyState>
      </div>
    );
  }

  const [from, to] =
    range === 'custom'
      ? [custom.from, custom.to]
      : range === 'all'
        ? // The log is ordered by date.
          [studyLog[0].date, studyLog.at(-1)!.date > today ? studyLog.at(-1)!.date : today]
        : [addDays(today, 1 - Number(range)), today];

  const totals = studyTime(subjects, studyLog, from, to);
  const sum = totals.reduce((n, s) => n + s.minutes, 0);
  const longest = totals[0]?.minutes ?? 0;

  const span = from <= to ? (Date.parse(to) - Date.parse(from)) / 86_400_000 + 1 : 0;
  const allowed = (unit: Unit) => (unit === 'day' ? span <= MAX_DAILY : unit === 'week' ? span <= MAX_DAILY * 5 : true);
  const unit = allowed(chosenUnit) ? chosenUnit : allowed('week') ? 'week' : 'month';
  const per = UNITS.find(([u]) => u === unit)![2];
  const tick = (date: string) => (unit === 'month' ? `${date.slice(5, 7)}/${date.slice(2, 4)}` : formatDate(date).slice(0, 5));
  const when = (date: string) => (unit === 'day' ? formatDate(date) : unit === 'week' ? `Semana de ${formatDate(date)}` : formatDate(date).slice(3));

  const slots = coloured(subjects, studyLog);
  const slotOf = chartSlots(slots, colors);
  const nameOf = new Map(subjects.map((s) => [s.id, s.name.trim() || 'Sem nome']));
  const inPeriod = new Set(totals.map((s) => s.id));
  const others = totals.some((s) => !slots.includes(s.id));
  const series = [
    ...slots.map((id) => ({ key: `s${id}`, name: nameOf.get(id)!, color: `var(--cat-${slotOf.get(id)})`, shown: inPeriod.has(id) })),
    { key: 'other', name: 'Outras', color: 'var(--cat-other)', shown: others },
  ].filter((s) => s.shown);

  const periods = timeline(studyLog, from, to, unit);
  const data: Datum[] = periods.map(({ date, total, bySubject }) => {
    const datum: Datum = { date, total };
    for (const [id, minutes] of bySubject) {
      const key = slots.includes(id) ? `s${id}` : 'other';
      datum[key] = ((datum[key] as number) ?? 0) + minutes;
    }
    return datum;
  });
  const ticks = ticksTo(Math.max(0, ...data.map((d) => d.total)));
  const studied = data.filter((d) => d.total > 0).reverse();
  const linesOf = (d: Datum) => [`Total: ${time(d.total)}`, ...series.map((s) => !!d[s.key] && `${s.name}: ${time(d[s.key] as number)}`)];

  return (
    <>
      <section class="panel" aria-labelledby="time-title">
        <PanelHeader id="time-title" eyebrow="Acompanhamento" title="Tempo de estudo">
          <div class="flex flex-wrap items-end gap-2">
            <select class="field" aria-label="Período" value={range} onChange={(e) => setRange(e.currentTarget.value as Range)}>
              <option value="7">Últimos 7 dias</option>
              <option value="30">Últimos 30 dias</option>
              <option value="90">Últimos 90 dias</option>
              <option value="all">Desde o início</option>
              <option value="custom">Escolher datas</option>
            </select>
            {range === 'custom' &&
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
        <div class="space-y-4 p-5">
          <p class="text-xs text-fg-2">
            {from > to ? 'A data inicial é depois da final.' : `${formatDate(from)} a ${formatDate(to)}: ${time(sum)} no total.`}
          </p>
          {totals.length === 0 ? (
            <p class="py-6 text-center text-fg-3">Nenhum tempo registrado neste período.</p>
          ) : (
            <ul class="space-y-3" aria-label="Tempo por matéria">
              {totals.map((s) => (
                <li key={s.id}>
                  <div class="flex items-baseline justify-between gap-3">
                    <span class="min-w-0 font-medium break-words">
                      <SubjectMark id={s.id} class="mr-2" />
                      {s.name}
                    </span>
                    <span class="num shrink-0 text-xs text-fg-2">
                      {time(s.minutes)} · {Math.round((s.minutes / sum) * 100)}%
                    </span>
                  </div>
                  <div class="mt-1 h-2" aria-hidden="true">
                    <div
                      class="meter h-full min-w-0.5 rounded-r-[4px]"
                      style={{ width: `${(s.minutes / longest) * 100}%`, background: `var(--cat-${colors.get(s.id)})` }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <div class="space-y-2">
        <div class="flex flex-wrap justify-end gap-1" role="group" aria-label="Agrupar por">
          {UNITS.map(([value, label]) => (
            <button
              key={value}
              type="button"
              class={`btn ${unit === value ? 'border-line-strong! bg-surface text-fg!' : ''}`}
              aria-pressed={unit === value}
              disabled={!allowed(value)}
              onClick={() => setUnit(value)}
            >
              {label}
            </button>
          ))}
        </div>
        <ChartCard
          title="Linha do tempo"
          question={`Quanto se estudou de cada matéria por ${per}?`}
          empty={totals.length === 0 && 'Nenhum tempo registrado neste período.'}
          table={{
            head: [UNITS.find(([u]) => u === unit)![1], 'Total', ...series.map((s) => s.name)],
            rows: studied.map((d) => [when(d.date), time(d.total), ...series.map((s) => (d[s.key] ? time(d[s.key] as number) : '—'))]),
          }}
        >
          <ChartContainer config={{}} className="aspect-auto h-64 w-full">
            <BarChart ref={focusable} accessibilityLayer data={data} margin={{ top: 8, right: 0, bottom: 0, left: 0 }} barCategoryGap={1}>
              <CartesianGrid vertical={false} />
              <XAxis dataKey="date" tickLine={false} axisLine={false} minTickGap={24} tickFormatter={tick} />
              <YAxis width={40} tickLine={false} axisLine={false} ticks={ticks} domain={[0, ticks.at(-1)!]} tickFormatter={hours} />
              <ChartTooltip content={tipOf<Datum>((d) => <Tip title={when(d.date)} lines={linesOf(d)} />)} />
              {series.map((s) => (
                <Bar key={s.key} dataKey={s.key} stackId="time" fill={s.color} stroke="var(--panel)" strokeWidth={1} maxBarSize={24} isAnimationActive={false} />
              ))}
            </BarChart>
          </ChartContainer>
          <Legend items={series.map((s) => [s.color, s.name])} />
        </ChartCard>
      </div>
    </>
  );
}
