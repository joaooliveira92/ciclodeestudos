import { SubjectColors, SubjectMark } from './SubjectMark';
import { ChartColumnStacked, ChevronLeft, ChevronRight } from 'lucide-preact';
import { useContext, useState } from 'preact/hooks';
import { useThumb } from '../state/useThumb';
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from 'recharts';
import type { StudyLogEntry, Subject } from '../db/types';
import { formatDate, formatDayMonth } from '../domain/date';
import { formatDecimal, formatHoursMinutes } from '../domain/format';
import { chartSlots } from '../domain/subjectColor';
import { coloured, customPeriod, periodOf, stepPeriod, studyTime, timeline, unitFor, type Grain, type Unit } from '../domain/tracking';
import { useToday } from '../state/useToday';
import { DatePicker } from './DatePicker';
import { EmptyState } from './EmptyState';
import { Field } from './Field';
import { PanelHeader } from './PanelHeader';
import { ChartCard, focusable, Legend, Tip, tipOf } from './stats/kit';
import { ChartContainer, ChartTooltip } from './ui/chart';
import { common } from '../i18n/common';
import { locale, messages } from '../i18n/locale';

const msg = messages(
  {
    range: (from: string, to: string) => `${from} a ${to}`,
    views: { time: 'Tempo de estudo', timeline: 'Linha do tempo' },
    presets: { day: 'Por dia', week: 'Por semana', month: 'Por mês', year: 'Por ano', all: 'Total' },
    inverted: 'A data inicial é depois da final.',
    previous: 'Período anterior',
    next: 'Próximo período',
    inTotal: (time: string) => `${time} no total`,
    interval: 'Intervalo',
    custom: 'Customizar',
    from: 'Data inicial',
    to: 'Data final',
    update: 'Atualizar',
    emptyTitle: 'Sem tempo registrado',
    emptyText: 'Os gráficos saem do tempo que você registra.',
    units: { day: 'dia', week: 'semana', month: 'mês' },
    heads: { day: 'Dia', week: 'Semana', month: 'Mês' },
    others: 'Outras',
    nothing: 'Nenhum tempo registrado neste período.',
    view: 'Visualização',
    tracking: 'Acompanhamento',
    bySubject: 'Tempo por disciplina',
    question: (unit: string) => `Quanto se estudou de cada disciplina por ${unit}?`,
  },
  {
    range: (from: string, to: string) => `${from} to ${to}`,
    views: { time: 'Study time', timeline: 'Timeline' },
    presets: { day: 'By day', week: 'By week', month: 'By month', year: 'By year', all: 'All time' },
    inverted: 'The start date is after the end date.',
    previous: 'Previous period',
    next: 'Next period',
    inTotal: (time: string) => `${time} in total`,
    interval: 'Interval',
    custom: 'Custom',
    from: 'Start date',
    to: 'End date',
    update: 'Update',
    emptyTitle: 'No time logged',
    emptyText: 'The charts come from the time you log.',
    units: { day: 'day', week: 'week', month: 'month' },
    heads: { day: 'Day', week: 'Week', month: 'Month' },
    others: 'Others',
    nothing: 'No time logged in this period.',
    view: 'View',
    tracking: 'Tracking',
    bySubject: 'Time by subject',
    question: (unit: string) => `How much was each subject studied per ${unit}?`,
  },
);

/** Steps of the hour axis, in minutes. */
const STEPS = [15, 30, 60, 120, 180, 300, 600, 1200, 3000, 6000, 12000, 30000];

/** At most five round ticks from zero past `max`. */
function ticksTo(max: number) {
  const step = STEPS.find((s) => max <= s * 4) ?? Math.ceil(max / 240) * 60;
  return Array.from({ length: Math.max(1, Math.ceil(max / step)) + 1 }, (_, i) => i * step);
}

const time = (minutes: number) => formatHoursMinutes(minutes) ?? `${minutes} min`;
const hours = (minutes: number) => (minutes && minutes < 60 ? `${minutes}min` : `${formatDecimal(minutes / 60)}h`);

const MONTH = new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric', timeZone: 'UTC' });
const WEEKDAY = new Intl.DateTimeFormat(locale, { weekday: 'short', timeZone: 'UTC' });
const weekday = (date: string) => WEEKDAY.format(new Date(`${date}T00:00:00Z`)).replace('.', '');
const dayMonth = (date: string) => formatDayMonth(date);
const range = (from: string, to: string) => (from === to ? formatDate(from) : msg.range(formatDate(from), formatDate(to)));

type Preset = Grain | 'all';
type View = 'time' | 'timeline';

const VIEWS: [View, string][] = [
  ['time', msg.views.time],
  ['timeline', msg.views.timeline],
];
const TIME_PRESETS: [Preset, string][] = [
  ['day', msg.presets.day],
  ['week', msg.presets.week],
  ['month', msg.presets.month],
  ['year', msg.presets.year],
  ['all', msg.presets.all],
];
const TIMELINE_PRESETS: [Preset, string][] = [
  ['week', msg.presets.week],
  ['month', msg.presets.month],
];

interface Dates {
  from: string | null;
  to: string | null;
}

/** The period one view shows: a preset around a day, or dates chosen by hand. */
function usePeriod(initial: Preset, studyLog: StudyLogEntry[], today: string) {
  const [preset, setPreset] = useState<Preset>(initial);
  // Null follows today past midnight.
  const [anchor, setAnchor] = useState<string | null>(null);
  const [custom, setCustom] = useState<Dates | null>(null);
  const day = anchor ?? today;
  const [from, to] = custom
    ? customPeriod(studyLog, today, custom.from, custom.to)
    : preset === 'all'
      ? customPeriod(studyLog, today, null, null)
      : periodOf(preset, day);
  const stepped = custom || preset === 'all' ? null : preset;
  const label =
    from > to
      ? msg.inverted
      : stepped === 'day'
        ? `${weekday(from)}, ${formatDate(from)}`
        : stepped === 'month'
          ? MONTH.format(new Date(`${from}T00:00:00Z`))
          : stepped === 'year'
            ? from.slice(0, 4)
            : range(from, to);

  return {
    from,
    to,
    label,
    custom,
    /** The preset in force, none while the dates were chosen by hand. */
    preset: custom ? null : preset,
    step:
      stepped &&
      ((by: 1 | -1) => {
        const next = stepPeriod(stepped, day, by);
        const [start, end] = periodOf(stepped, next);
        // Back on the current period it is today again, so that the other presets open around today.
        setAnchor(today >= start && today <= end ? null : next);
      }),
    choose: (next: Preset) => {
      setPreset(next);
      setCustom(null);
    },
    apply: setCustom,
  };
}

type Period = ReturnType<typeof usePeriod>;

function PeriodNav({ period, total }: { period: Period; total: number }) {
  return (
    <div class="flex items-center justify-between gap-3">
      <button type="button" class="btn size-8 shrink-0 px-0!" aria-label={msg.previous} disabled={!period.step} onClick={() => period.step?.(-1)}>
        <ChevronLeft size={14} aria-hidden="true" />
      </button>
      <p class="min-w-0 text-center" aria-live="polite">
        <span class="num block font-semibold first-letter:uppercase">{period.label}</span>
        <span class="num block text-xs text-fg-2">{msg.inTotal(time(total))}</span>
      </p>
      <button type="button" class="btn size-8 shrink-0 px-0!" aria-label={msg.next} disabled={!period.step} onClick={() => period.step?.(1)}>
        <ChevronRight size={14} aria-hidden="true" />
      </button>
    </div>
  );
}

/** The chosen button's frame and fill come from the highlight that slides between them. */
const pressed = (on: boolean) => `btn ${on ? 'border-transparent! text-fg!' : ''}`;

/** The presets under a chart, and the form for other dates. */
function PeriodButtons({ period, presets }: { period: Period; presets: [Preset, string][] }) {
  const thumb = useThumb<HTMLDivElement>();
  const [open, setOpen] = useState(period.custom !== null);
  const [draft, setDraft] = useState<Dates>(period.custom ?? { from: null, to: null });
  return (
    <div class="space-y-3">
      <div ref={thumb.ref} class="thumbed flex flex-wrap justify-center gap-1" role="group" aria-label={msg.interval}>
        {presets.map(([value, label]) => (
          <button
            key={value}
            type="button"
            class={pressed(period.preset === value)}
            aria-pressed={period.preset === value}
            data-thumb={period.preset === value || undefined}
            onClick={() => {
              period.choose(value);
              setOpen(false);
            }}
          >
            {label}
          </button>
        ))}
        <button type="button" class={pressed(period.custom !== null)} aria-expanded={open} onClick={() => setOpen(!open)}>
          {msg.custom}
        </button>
      </div>
      {open && (
        <form
          class="flex flex-wrap items-end justify-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            period.apply(draft);
          }}
        >
          {(['from', 'to'] as const).map((key) => (
            <Field key={key} label={key === 'from' ? msg.from : msg.to}>
              <DatePicker
                label={key === 'from' ? msg.from : msg.to}
                class="field"
                value={draft[key]}
                onChange={(date) => setDraft((d) => ({ ...d, [key]: date }))}
              />
            </Field>
          ))}
          <button type="submit" class="btn-primary">
            {msg.update}
          </button>
        </form>
      )}
    </div>
  );
}

interface Datum {
  date: string;
  total: number;
  [series: string]: string | number;
}

export function Tracking({ subjects, studyLog }: { subjects: Subject[]; studyLog: StudyLogEntry[] }) {
  const today = useToday();
  const colors = useContext(SubjectColors);
  const [view, setView] = useState<View>('time');
  const views = useThumb<HTMLDivElement>();
  // Each view keeps its own period while the other is showing.
  const timePeriod = usePeriod('month', studyLog, today);
  const timelinePeriod = usePeriod('week', studyLog, today);

  if (studyLog.length === 0) {
    return (
      <div class="panel">
        <EmptyState icon={ChartColumnStacked} title={msg.emptyTitle} action={<a class="btn-primary" href="#nova-atividade">{common.registerActivity}</a>}>
          {msg.emptyText}
        </EmptyState>
      </div>
    );
  }

  const period = view === 'time' ? timePeriod : timelinePeriod;
  const { from, to } = period;
  const totals = studyTime(subjects, studyLog, from, to);
  const sum = totals.reduce((n, s) => n + s.minutes, 0);
  const longest = totals[0]?.minutes ?? 0;

  const unit: Unit = period.preset === 'week' ? 'day' : period.preset === 'month' ? 'week' : unitFor(from, to);
  const per = msg.units[unit];
  // The first and last weeks or months are cut at the ends of the period.
  const span = (date: string): [string, string] => {
    const [start, end] = periodOf(unit, date);
    return [start < from ? from : start, end > to ? to : end];
  };
  const tick = (date: string) =>
    unit === 'month'
      ? `${date.slice(5, 7)}/${date.slice(2, 4)}`
      : period.preset === 'week'
        ? `${weekday(date)} ${date.slice(8)}`
        : dayMonth(span(date)[0]);
  const when = (date: string) =>
    unit === 'day' ? `${weekday(date)}, ${formatDate(date)}` : unit === 'week' ? range(...span(date)) : MONTH.format(new Date(`${date}T00:00:00Z`));

  const slots = coloured(subjects, studyLog);
  const slotOf = chartSlots(slots, colors, new Set(subjects.filter((s) => s.color !== null).map((s) => s.id)));
  const nameOf = new Map(subjects.map((s) => [s.id, s.name.trim() || common.noName]));
  const inPeriod = new Set(totals.map((s) => s.id));
  const others = totals.some((s) => !slots.includes(s.id));
  const series = [
    ...slots.map((id) => ({ key: `s${id}`, name: nameOf.get(id)!, color: `var(--cat-${slotOf.get(id)})`, shown: inPeriod.has(id) })),
    { key: 'other', name: msg.others, color: 'var(--cat-other)', shown: others },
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

  const nothing = totals.length === 0 && msg.nothing;

  return (
    <>
      <div ref={views.ref} class="thumbed mb-3 flex flex-wrap gap-1" role="group" aria-label={msg.view}>
        {VIEWS.map(([value, label]) => (
          <button key={value} type="button" class={pressed(view === value)} aria-pressed={view === value} data-thumb={view === value || undefined} onClick={() => setView(value)}>
            {label}
          </button>
        ))}
      </div>

      {view === 'time' ? (
        <section class="panel" aria-labelledby="time-title">
          <PanelHeader id="time-title" eyebrow={msg.tracking} title={msg.views.time} />
          <div class="space-y-4 p-5">
            <PeriodNav period={period} total={sum} />
            {nothing ? (
              <p class="py-6 text-center text-fg-3">{nothing}</p>
            ) : (
              <ul class="space-y-3" aria-label={msg.bySubject}>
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
            <PeriodButtons key="time" period={period} presets={TIME_PRESETS} />
          </div>
        </section>
      ) : (
        <ChartCard
          title={msg.views.timeline}
          question={msg.question(per)}
          empty={nothing}
          table={{
            head: [msg.heads[unit], 'Total', ...series.map((s) => s.name)],
            rows: studied.map((d) => [when(d.date), time(d.total), ...series.map((s) => (d[s.key] ? time(d[s.key] as number) : '—'))]),
          }}
          above={
            <div class="mt-4">
              <PeriodNav period={period} total={sum} />
            </div>
          }
          below={
            <div class="mt-4">
              <PeriodButtons key="timeline" period={period} presets={TIMELINE_PRESETS} />
            </div>
          }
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
      )}
    </>
  );
}
