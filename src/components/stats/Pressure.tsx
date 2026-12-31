import { openSettings } from '../../state/settings';
import { useState } from 'preact/hooks';
import { Area, AreaChart, CartesianGrid, PolarAngleAxis, RadialBar, RadialBarChart, ReferenceLine, XAxis, YAxis } from 'recharts';
import type { QuestionTopic, StudyLogEntry } from '../../db/types';
import { heatDays, pace, reviewForecast, studyWeeks } from '../../domain/analytics';
import type { SessionResult } from '../../domain/practice';
import { formatDate } from '../../domain/date';
import { formatDecimal } from '../../domain/format';
import { ChartContainer, ChartTooltip } from '../ui/chart';
import { ChartCard, focusable, Legend, Tip, tipOf } from './kit';
import { SlidingNumber } from '../SlidingNumber';

const HORIZON = 30;
const shortDate = (iso: string) => formatDate(iso).slice(0, 5);
const one = (n: number) => formatDecimal(Math.round(n * 10) / 10);

interface TopicsProps {
  topics: QuestionTopic[];
  today: string;
  gaps: number[];
}

const TIERS = [
  ['high', 'var(--tier-1)', 'prioridade alta'],
  ['medium', 'var(--tier-2)', 'média'],
  ['low', 'var(--tier-3)', 'baixa ou sem'],
] as const;

function Debt({ topics, today, gaps }: TopicsProps) {
  const [rate, setRate] = useState(4);
  const { late, series, clearsIn } = reviewForecast(topics, today, gaps, HORIZON, rate);
  const idle = series.every((d) => d.high + d.medium + d.low === 0);
  return (
    <ChartCard
      class="lg:col-span-4"
      title="Dívida de revisões"
      question={`O que sobra por fazer nos próximos ${HORIZON} dias, no ritmo simulado.`}
      table={{
        head: ['Dia', 'Alta', 'Média', 'Baixa ou sem'],
        rows: series.map((d) => [formatDate(d.date), d.high, d.medium, d.low]),
      }}
    >
      {idle ? (
        <p class="py-10 text-center text-fg-3">Neste ritmo não sobra revisão em nenhum dia.</p>
      ) : (
        <>
          <ChartContainer config={{}} className="aspect-auto h-48 w-full">
            <AreaChart ref={focusable} accessibilityLayer data={series} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
              <CartesianGrid vertical={false} />
              <XAxis dataKey="date" tickLine={false} axisLine={false} minTickGap={24} tickFormatter={shortDate} />
              <YAxis width={32} tickLine={false} axisLine={false} allowDecimals={false} />
              <ChartTooltip
                content={tipOf<(typeof series)[number]>((d) => (
                  <Tip
                    title={formatDate(d.date)}
                    lines={[`${d.high + d.medium + d.low} por fazer`, ...TIERS.map(([key, , label]) => `${d[key]} ${label}`)]}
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
        Simular <b class="num">{rate}</b> {rate === 1 ? 'revisão' : 'revisões'} por dia
        <input type="range" class="range" min="1" max="20" value={rate} onInput={(e) => setRate(Number(e.currentTarget.value))} />
      </label>
      <p class="text-[13px] text-fg-2" data-debt>
        {late === 0 ? 'Nada atrasado hoje.' : `${late} ${late === 1 ? 'atrasada' : 'atrasadas'} hoje.`}{' '}
        {clearsIn === null
          ? `Neste ritmo a fila não zera em ${HORIZON} dias.`
          : clearsIn === 0
            ? 'A fila zera hoje.'
            : `A fila zera em ${clearsIn} ${clearsIn === 1 ? 'dia' : 'dias'}.`}
      </p>
    </ChartCard>
  );
}

function Countdown({ topics, today, gaps, examDate, sessions }: TopicsProps & { examDate: string | null; sessions: SessionResult[] }) {
  const p = examDate === null ? null : pace(topics, gaps, today, examDate, sessions);
  const share = p && p.goal ? p.done / p.goal : 0;
  return (
    <ChartCard class="lg:col-span-2" title="Até a prova" question="Dá tempo de cumprir as metas dos assuntos?">
      {!p ? (
        <p class="py-10 text-center text-fg-3">
          <button type="button" class="text-fg underline" onClick={() => openSettings('perfil')}>
            Informe a data da prova
          </button>{' '}
          no Perfil do aluno.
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
              <span class="text-xs text-fg-2">{p.daysLeft === 1 ? 'dia' : 'dias'}</span>
            </p>
          </div>
          <p class="num mt-2 text-center text-xs text-fg-2">
            <SlidingNumber value={formatDecimal(p.done)} /> de <SlidingNumber value={formatDecimal(p.goal)} /> questões das metas
          </p>
          <p class="mt-2 text-center text-[13px]">
            {p.daysLeft < 0
              ? `A prova foi em ${formatDate(examDate)}.`
              : p.goal === 0
                ? 'Cadastre assuntos para ter metas.'
                : p.done >= p.goal
                  ? 'Metas cumpridas.'
                  : p.needed === null
                    ? 'A prova é hoje.'
                    : `São ${one(p.needed)} por dia; seu ritmo é ${one(p.current)}.`}
          </p>
        </div>
      )}
    </ChartCard>
  );
}

function Consistency({ topics, today, gaps, sessions }: TopicsProps & { sessions: SessionResult[] }) {
  const days = heatDays(topics, gaps, today, undefined, sessions);
  const most = Math.max(1, ...days.map((d) => d.total));
  const studied = days.filter((d) => d.total > 0);
  const weeks = Array.from({ length: Math.ceil(days.length / 7) }, (_, i) => days.slice(i * 7, i * 7 + 7));
  return (
    <ChartCard
      class="lg:col-span-3"
      title="Constância"
      question="Questões por dia nas últimas 26 semanas. Cor mais forte, mais questões."
      table={{
        head: ['Semana de', 'Dias com questões', 'Questões'],
        rows: weeks
          .map((w) => [formatDate(w[0].date), w.filter((d) => d.total > 0).length, w.reduce((sum, d) => sum + d.total, 0)])
          .reverse(),
      }}
    >
      <div
        class="grid grid-flow-col grid-rows-7 justify-start gap-[2px] overflow-x-auto"
        style={{ gridAutoColumns: '11px' }}
        role="img"
        aria-label={`${studied.length} dias com questões nas últimas 26 semanas.`}
        data-heat
      >
        {days.map((d) => (
          <span
            key={d.date}
            class="h-[11px] rounded-[2px] bg-line"
            // A quarter of the range each, so one huge day doesn't wash out the others.
            style={d.total ? { background: `color-mix(in srgb, var(--series) ${Math.ceil((d.total / most) * 4) * 25}%, var(--line))` } : undefined}
            title={`${formatDate(d.date)}: ${d.total} questões`}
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
      title="Horas estudadas"
      question={planned === null ? 'Horas por semana nesta matéria.' : 'Horas por semana contra a sua carga horária.'}
      empty={log.length === 0 && 'O registro começa quando você atualizar a CH estudada em Controle de onde parei.'}
      table={{ head: ['Semana de', 'Horas'], rows: data.map((d) => [formatDate(d.date), one(d.hours)]).reverse() }}
    >
      <ChartContainer config={{}} className="aspect-auto h-44 w-full">
        <AreaChart ref={focusable} accessibilityLayer data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
          <CartesianGrid vertical={false} />
          <XAxis dataKey="date" tickLine={false} axisLine={false} minTickGap={24} tickFormatter={shortDate} />
          <YAxis width={32} domain={[0, top]} tickLine={false} axisLine={false} allowDecimals={false} />
          <ChartTooltip
            content={tipOf<(typeof data)[number]>((d) => (
              <Tip title={`Semana de ${formatDate(d.date)}`} lines={[`${one(d.hours)} h estudadas`, planned !== null && `${one(planned)} h planejadas`]} />
            ))}
          />
          {planned !== null && <ReferenceLine y={planned} stroke="var(--ok)" strokeDasharray="4 4" />}
          <Area dataKey="hours" type="monotone" stroke="var(--series)" strokeWidth={2} fill="var(--series)" fillOpacity={0.18} isAnimationActive={false} />
        </AreaChart>
      </ChartContainer>
      {planned !== null && <Legend items={[['var(--series)', 'estudadas'], ['var(--ok)', 'planejadas']]} />}
    </ChartCard>
  );
}

interface Props extends TopicsProps {
  sessions: SessionResult[];
  examDate: string | null;
  log: StudyLogEntry[];
  /** Planned hours a week; null when looking at one subject, which has no share of them. */
  planned: number | null;
}

export const Pressure = ({ topics, today, gaps, examDate, log, planned, sessions }: Props) => (
  <div class="grid gap-4 lg:grid-cols-6">
    <Debt topics={topics} today={today} gaps={gaps} />
    <Countdown topics={topics} today={today} gaps={gaps} examDate={examDate} sessions={sessions} />
    <Consistency topics={topics} today={today} gaps={gaps} sessions={sessions} />
    <Hours log={log} today={today} planned={planned} />
  </div>
);
