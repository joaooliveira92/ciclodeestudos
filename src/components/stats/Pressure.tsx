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
import { messages } from '../../i18n/locale';

const msg = messages(
  {
    tiers: ['prioridade alta', 'média', 'baixa ou sem'],
    debt: 'Dívida de revisões',
    debtQuestion: (days: number) => `O que sobra por fazer nos próximos ${days} dias, no ritmo simulado.`,
    heads: ['Dia', 'Alta', 'Média', 'Baixa ou sem'],
    idle: 'Neste ritmo não sobra revisão em nenhum dia.',
    toDo: (n: number) => `${n} por fazer`,
    simulate: 'Simular',
    perDay: (n: number): string => (n === 1 ? 'revisão por dia' : 'revisões por dia'),
    nothingLate: 'Nada atrasado hoje.',
    lateToday: (n: number) => `${n} ${n === 1 ? 'atrasada' : 'atrasadas'} hoje.`,
    never: (days: number) => `Neste ritmo a fila não zera em ${days} dias.`,
    clearsToday: 'A fila zera hoje.',
    clearsIn: (n: number) => `A fila zera em ${n} ${n === 1 ? 'dia' : 'dias'}.`,
    untilExam: 'Até a prova',
    untilExamQuestion: 'Dá tempo de cumprir as metas dos assuntos?',
    enterDate: 'Informe a data da prova',
    inProfile: 'no Perfil do aluno.',
    day: 'dia',
    days: 'dias',
    of: 'de',
    ofTargets: 'questões das metas',
    examWas: (date: string) => `A prova foi em ${date}.`,
    needTopics: 'Cadastre assuntos para ter metas.',
    met: 'Metas cumpridas.',
    examToday: 'A prova é hoje.',
    pace: (needed: string, current: string) => `São ${needed} por dia; seu ritmo é ${current}.`,
    consistency: 'Constância',
    consistencyQuestion: 'Questões por dia nas últimas 26 semanas. Cor mais forte, mais questões.',
    weekOfHead: 'Semana de',
    daysWith: 'Dias com questões',
    questions: 'Questões',
    heat: (n: number) => `${n} dias com questões nas últimas 26 semanas.`,
    heatDay: (date: string, n: number) => `${date}: ${n} questões`,
    hours: 'Horas estudadas',
    hoursSubject: 'Horas por semana nesta disciplina.',
    hoursPlanned: 'Horas por semana contra a sua carga horária.',
    hoursEmpty: 'O registro começa quando você registra uma atividade ou atualiza a CH estudada em Controle de onde parei.',
    hoursHead: 'Horas',
    weekOf: (date: string) => `Semana de ${date}`,
    hStudied: (n: string) => `${n} h estudadas`,
    hPlanned: (n: string) => `${n} h planejadas`,
    studied: 'estudadas',
    planned: 'planejadas',
  },
  {
    tiers: ['high priority', 'medium', 'low or none'],
    debt: 'Review backlog',
    debtQuestion: (days: number) => `What is left to do over the next ${days} days, at the simulated pace.`,
    heads: ['Day', 'High', 'Medium', 'Low or none'],
    idle: 'At this pace no review is left over on any day.',
    toDo: (n: number) => `${n} to do`,
    simulate: 'Simulate',
    perDay: (n: number): string => (n === 1 ? 'review a day' : 'reviews a day'),
    nothingLate: 'Nothing late today.',
    lateToday: (n: number) => `${n} late today.`,
    never: (days: number) => `At this pace the queue doesn’t clear in ${days} days.`,
    clearsToday: 'The queue clears today.',
    clearsIn: (n: number) => `The queue clears in ${n} ${n === 1 ? 'day' : 'days'}.`,
    untilExam: 'Until the exam',
    untilExamQuestion: 'Is there time to meet the topic targets?',
    enterDate: 'Enter the exam date',
    inProfile: 'in the Student profile.',
    day: 'day',
    days: 'days',
    of: 'of',
    ofTargets: 'target questions',
    examWas: (date: string) => `The exam was on ${date}.`,
    needTopics: 'Add topics to get targets.',
    met: 'Targets met.',
    examToday: 'The exam is today.',
    pace: (needed: string, current: string) => `You need ${needed} a day; your pace is ${current}.`,
    consistency: 'Consistency',
    consistencyQuestion: 'Questions per day over the last 26 weeks. The stronger the color, the more questions.',
    weekOfHead: 'Week of',
    daysWith: 'Days with questions',
    questions: 'Questions',
    heat: (n: number) => `${n} days with questions in the last 26 weeks.`,
    heatDay: (date: string, n: number) => `${date}: ${n} questions`,
    hours: 'Hours studied',
    hoursSubject: 'Hours per week in this subject.',
    hoursPlanned: 'Hours per week against your weekly load.',
    hoursEmpty: 'Records start when you log an activity or update the time studied under Where I stopped.',
    hoursHead: 'Hours',
    weekOf: (date: string) => `Week of ${date}`,
    hStudied: (n: string) => `${n} h studied`,
    hPlanned: (n: string) => `${n} h planned`,
    studied: 'studied',
    planned: 'planned',
  },
);

const HORIZON = 30;
const one = (n: number) => formatDecimal(Math.round(n * 10) / 10);

interface TopicsProps {
  topics: QuestionTopic[];
  today: string;
  gaps: number[];
}

const TIERS = [
  ['high', 'var(--tier-1)', msg.tiers[0]],
  ['medium', 'var(--tier-2)', msg.tiers[1]],
  ['low', 'var(--tier-3)', msg.tiers[2]],
] as const;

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
                    lines={[msg.toDo(d.high + d.medium + d.low), ...TIERS.map(([key, , label]) => `${d[key]} ${label}`)]}
                  />
                ))}
              />
              {TIERS.map(([key, color]) => (
                <Area key={key} dataKey={key} type="stepAfter" stackId="debt" stroke={color} fill={color} fillOpacity={0.45} isAnimationActive={false} />
              ))}
            </AreaChart>
          </ChartContainer>
          <Legend items={TIERS.map(([, color, label]) => [color, label])} />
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
    <ChartCard class="lg:col-span-2" title={msg.untilExam} question={msg.untilExamQuestion}>
      {!p ? (
        <p class="py-10 text-center text-fg-3">
          <button type="button" class="text-fg underline" onClick={() => openSettings('perfil')}>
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
  /** Planned hours a week; null when looking at one subject, which has no share of them. */
  planned: number | null;
}

export const Pressure = ({ topics, today, gaps, examDate, log, planned, extra }: Props) => (
  <div class="grid gap-4 lg:grid-cols-6">
    <Debt topics={topics} today={today} gaps={gaps} />
    <Countdown topics={topics} today={today} gaps={gaps} examDate={examDate} extra={extra} />
    <Consistency topics={topics} today={today} gaps={gaps} extra={extra} />
    <Hours log={log} today={today} planned={planned} />
  </div>
);
