import { openSettings } from '../../state/settings';
import { useState } from 'preact/hooks';
import { Area, AreaChart, CartesianGrid, PolarAngleAxis, RadialBar, RadialBarChart, ReferenceLine, XAxis, YAxis } from 'recharts';
import type { QuestionTopic, StudyLogEntry } from '../../db/types';
import { heatDays, pace, reviewForecast, studyWeeks } from '../../domain/analytics';
import type { PracticeResult } from '../../domain/practice';
import { formatDate, formatDayMonth } from '../../domain/date';
import { formatDecimal } from '../../domain/format';
import { ChartContainer, ChartTooltip } from '../ui/chart';
import { ChartCard, focusable, Legend, Tip, tipOf } from './kit';
import { SlidingNumber } from '../SlidingNumber';
import { localized, messages } from '../../i18n/locale';
import en from '../../locales/en-US/components/stats/Pressure';
import pt from '../../locales/pt-BR/components/stats/Pressure';

const msg = messages(en, pt);

const HORIZON = 30;
const one = (n: number) => formatDecimal(Math.round(n * 10) / 10);

interface TopicsProps {
  topics: QuestionTopic[];
  today: string;
  gaps: number[];
}

const TIERS = localized(() => [
  ['high', 'var(--tier-1)', msg.tiers[0]],
  ['medium', 'var(--tier-2)', msg.tiers[1]],
  ['low', 'var(--tier-3)', msg.tiers[2]],
] as const);

function Debt({ topics, today, gaps }: TopicsProps) {
  const [rate, setRate] = useState(4);
  const { late, series, clearsIn } = reviewForecast(topics, today, gaps, HORIZON, rate);
  const idle = series.every((d) => d.high + d.medium + d.low === 0);
  return (
    <ChartCard
      class="lg:col-span-4"
      title={msg.debt}
      question={msg.debtQuestion(HORIZON)}
      table={{
        head: msg.heads,
        rows: series.map((d) => [formatDate(d.date), d.high, d.medium, d.low]),
      }}
    >
      {idle ? (
        <p class="py-10 text-center text-fg-3">{msg.idle}</p>
      ) : (
        <>
          <ChartContainer config={{}} className="aspect-auto h-48 w-full">
            <AreaChart ref={focusable} accessibilityLayer data={series} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
              <CartesianGrid vertical={false} />
              <XAxis dataKey="date" tickLine={false} axisLine={false} minTickGap={24} tickFormatter={formatDayMonth} />
              <YAxis width={32} tickLine={false} axisLine={false} allowDecimals={false} />
              <ChartTooltip
                content={tipOf<(typeof series)[number]>((d) => (
                  <Tip
                    title={formatDate(d.date)}
                    lines={[msg.toDo(d.high + d.medium + d.low), ...TIERS().map(([key, , label]) => `${d[key]} ${label}`)]}
                  />
                ))}
              />
              {TIERS().map(([key, color]) => (
                <Area key={key} dataKey={key} type="stepAfter" stackId="debt" stroke={color} fill={color} fillOpacity={0.45} isAnimationActive={false} />
              ))}
            </AreaChart>
          </ChartContainer>
          <Legend items={TIERS().map(([, color, label]) => [color, label])} />
        </>
      )}
      <label class="mt-3 block text-[13px]">
        {msg.simulate} <b class="num">{rate}</b> {msg.perDay(rate)}
        <input type="range" class="range" min="1" max="20" value={rate} onInput={(e) => setRate(Number(e.currentTarget.value))} />
      </label>
      <p class="text-[13px] text-fg-2" data-debt>
        {late === 0 ? msg.nothingLate : msg.lateToday(late)}{' '}
        {clearsIn === null
          ? msg.never(HORIZON)
          : clearsIn === 0
            ? msg.clearsToday
            : msg.clearsIn(clearsIn)}
      </p>
    </ChartCard>
  );
}

function Countdown({ topics, today, gaps, examDate, extra }: TopicsProps & { examDate: string | null; extra: PracticeResult[] }) {
  const p = examDate === null ? null : pace(topics, gaps, today, examDate, extra);
  const share = p && p.goal ? p.done / p.goal : 0;
  return (
    <ChartCard class={gaps.length > 0 ? 'lg:col-span-2' : 'lg:col-span-6'} title={msg.untilExam} question={msg.untilExamQuestion}>
      {!p ? (
        <p class="py-10 text-center text-fg-3">
          <button type="button" class="text-fg underline" onClick={() => openSettings('profile')}>
            {msg.enterDate}
          </button>{' '}
          {msg.inProfile}
        </p>
      ) : (
        <div data-countdown>
          <div class="relative">
            <ChartContainer config={{}} className="mx-auto aspect-auto h-40 w-full" aria-hidden="true">
              <RadialBarChart data={[{ value: share * 100 }]} startAngle={90} endAngle={-270} innerRadius="76%" outerRadius="100%">
                <PolarAngleAxis type="number" domain={[0, 100]} tick={false} />
                <RadialBar dataKey="value" background cornerRadius={8} fill="var(--series)" isAnimationActive={false} />
              </RadialBarChart>
            </ChartContainer>
            <p class="absolute inset-0 flex flex-col items-center justify-center">
              <span class="num text-2xl font-semibold"><SlidingNumber value={Math.max(0, p.daysLeft)} /></span>
              <span class="text-xs text-fg-2">{p.daysLeft === 1 ? msg.day : msg.days}</span>
            </p>
          </div>
          <p class="num mt-2 text-center text-xs text-fg-2">
            <SlidingNumber value={formatDecimal(p.done)} /> {msg.of} <SlidingNumber value={formatDecimal(p.goal)} /> {msg.ofTargets}
          </p>
          <p class="mt-2 text-center text-[13px]">
            {p.daysLeft < 0
              ? msg.examWas(formatDate(examDate))
              : p.goal === 0
                ? msg.needTopics
                : p.done >= p.goal
                  ? msg.met
                  : p.needed === null
                    ? msg.examToday
                    : msg.pace(one(p.needed), one(p.current))}
          </p>
        </div>
      )}
    </ChartCard>
  );
}

function Consistency({ topics, today, gaps, extra }: TopicsProps & { extra: PracticeResult[] }) {
  const days = heatDays(topics, gaps, today, undefined, extra);
  const most = Math.max(1, ...days.map((d) => d.total));
  const studied = days.filter((d) => d.total > 0);
  const weeks = Array.from({ length: Math.ceil(days.length / 7) }, (_, i) => days.slice(i * 7, i * 7 + 7));
  return (
    <ChartCard
      class="lg:col-span-3"
      title={msg.consistency}
      question={msg.consistencyQuestion}
      table={{
        head: [msg.weekOfHead, msg.daysWith, msg.questions],
        rows: weeks
          .map((w) => [formatDate(w[0].date), w.filter((d) => d.total > 0).length, w.reduce((sum, d) => sum + d.total, 0)])
          .reverse(),
      }}
    >
      <div
        class="grid grid-flow-col grid-rows-7 justify-start gap-[2px] overflow-x-auto"
        style={{ gridAutoColumns: '11px' }}
        role="img"
        aria-label={msg.heat(studied.length)}
        data-heat
      >
        {days.map((d) => (
          <span
            key={d.date}
            class="h-[11px] rounded-[2px] bg-line"
            // A quarter of the range each, so one huge day doesn't wash out the others.
            style={d.total ? { background: `color-mix(in srgb, var(--series) ${Math.ceil((d.total / most) * 4) * 25}%, var(--line))` } : undefined}
            title={msg.heatDay(formatDate(d.date), d.total)}
          />
        ))}
      </div>
    </ChartCard>
  );
}

function Hours({ log, today, planned }: { log: StudyLogEntry[]; today: string; planned: number | null }) {
  const data = studyWeeks(log, today).map((w) => ({ ...w, hours: w.minutes / 60 }));
  const top = Math.ceil(Math.max(planned ?? 0, ...data.map((d) => d.hours), 1));
  return (
    <ChartCard
      class="lg:col-span-3"
      title={msg.hours}
      question={planned === null ? msg.hoursSubject : msg.hoursPlanned}
      empty={log.length === 0 && msg.hoursEmpty}
      table={{ head: [msg.weekOfHead, msg.hoursHead], rows: data.map((d) => [formatDate(d.date), one(d.hours)]).reverse() }}
    >
      <ChartContainer config={{}} className="aspect-auto h-44 w-full">
        <AreaChart ref={focusable} accessibilityLayer data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
          <CartesianGrid vertical={false} />
          <XAxis dataKey="date" tickLine={false} axisLine={false} minTickGap={24} tickFormatter={formatDayMonth} />
          <YAxis width={32} domain={[0, top]} tickLine={false} axisLine={false} allowDecimals={false} />
          <ChartTooltip
            content={tipOf<(typeof data)[number]>((d) => (
              <Tip title={msg.weekOf(formatDate(d.date))} lines={[msg.hStudied(one(d.hours)), planned !== null && msg.hPlanned(one(planned))]} />
            ))}
          />
          {planned !== null && <ReferenceLine y={planned} stroke="var(--ok)" strokeDasharray="4 4" />}
          <Area dataKey="hours" type="monotone" stroke="var(--series)" strokeWidth={2} fill="var(--series)" fillOpacity={0.18} isAnimationActive={false} />
        </AreaChart>
      </ChartContainer>
      {planned !== null && <Legend items={[['var(--series)', msg.studied], ['var(--ok)', msg.planned]]} />}
    </ChartCard>
  );
}

interface Props extends TopicsProps {
  extra: PracticeResult[];
  examDate: string | null;
  log: StudyLogEntry[];
  /** Planned hours a week; null when looking at chosen subjects, which have no share of them. */
  planned: number | null;
}

export const Pressure = ({ topics, today, gaps, examDate, log, planned, extra }: Props) => (
  <div class="grid gap-4 lg:grid-cols-6">
    {gaps.length > 0 && <Debt topics={topics} today={today} gaps={gaps} />}
    <Countdown topics={topics} today={today} gaps={gaps} examDate={examDate} extra={extra} />
    <Consistency topics={topics} today={today} gaps={gaps} extra={extra} />
    <Hours log={log} today={today} planned={planned} />
  </div>
);
