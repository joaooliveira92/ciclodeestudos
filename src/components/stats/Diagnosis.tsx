import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  Pie,
  PieChart,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ReferenceLine,
  XAxis,
  YAxis,
} from 'recharts';
import type { QuestionTopic } from '../../db/types';
import { effortGap, mastery, retention, TOPIC_STATES, topicStates, type SubjectRow, type TopicState } from '../../domain/analytics';
import { formatAccuracy, ROUND_LABELS } from '../../domain/questions';
import { ChartContainer, ChartTooltip } from '../ui/chart';
import { ChartCard, focusable, Legend, Tip, tipOf } from './kit';
import { SlidingNumber } from '../SlidingNumber';

interface Props {
  rows: SubjectRow[];
  /** The topics in focus: all of them, or one subject's. */
  topics: QuestionTopic[];
  byPoints: boolean;
  target: number;
  /** The target of the subject in focus, or the general one. */
  focusTarget: number;
  focus: number | null;
  onFocus: (id: number | null) => void;
  today: string;
  gaps: number[];
}

const whole = (n: number) => Math.round(n);
const short = (name: string) => (name.length > 11 ? `${name.slice(0, 10)}…` : name);

function Effort({ rows, byPoints, focus, onFocus }: Props) {
  const data = effortGap(rows).map((g) => ({
    ...g,
    name: g.row.name,
    label: `${g.gap > 0 ? '+' : ''}${whole(g.gap)}`,
  }));
  const what = byPoints ? 'dos pontos' : 'da ênfase';
  const reach = Math.max(10, ...data.map((d) => Math.abs(d.gap)));
  return (
    <ChartCard
      class="lg:col-span-3"
      title="Esforço × prova"
      question={`Fatia das minhas questões menos a fatia ${what}, em pontos percentuais.`}
      empty={data.length === 0 && 'Registre questões em disciplinas do ciclo.'}
      table={{
        head: ['Disciplina', '% das questões', `% ${what}`, 'Diferença'],
        rows: data.map((d) => [d.name, formatAccuracy(d.questions), formatAccuracy(d.value), d.label]),
      }}
    >
      <ChartContainer config={{}} className="aspect-auto w-full" style={{ height: `${data.length * 30 + 8}px` }}>
        <BarChart ref={focusable} accessibilityLayer layout="vertical" data={data} margin={{ top: 0, right: 8, bottom: 0, left: 0 }}>
          <XAxis type="number" hide domain={[-reach * 1.3, reach * 1.3]} />
          <YAxis type="category" dataKey="name" width={120} tickLine={false} axisLine={false} interval={0} />
          <ReferenceLine x={0} stroke="var(--line-strong)" />
          <ChartTooltip
            content={tipOf<(typeof data)[number]>((d) => (
              <Tip title={d.name} lines={[`${formatAccuracy(d.questions)} das questões`, `${formatAccuracy(d.value)} ${what}`]} />
            ))}
          />
          <Bar
            dataKey="gap"
            barSize={14}
            isAnimationActive={false}
            class="cursor-pointer"
            onClick={(d: { payload?: { row: SubjectRow } }) => onFocus(d.payload!.row.id === focus ? null : d.payload!.row.id)}
            shape={(props: any) => {
              const left = Math.min(props.x, props.x + props.width);
              const width = Math.abs(props.width);
              const over = props.payload.gap > 0;
              return (
                <g opacity={focus === null || props.payload.row.id === focus ? 1 : 0.3}>
                  <rect x={left} y={props.y} width={width} height={props.height} rx={3} fill={over ? 'var(--series)' : 'var(--series-2)'} />
                  <text x={over ? left + width + 6 : left - 6} y={props.y + props.height / 2} text-anchor={over ? 'start' : 'end'} dominant-baseline="central" class="fill-foreground">
                    {props.payload.label}
                  </text>
                </g>
              );
            }}
          />
        </BarChart>
      </ChartContainer>
      <Legend items={[['var(--series)', 'mais esforço do que vale'], ['var(--series-2)', 'vale mais do que recebe']]} />
    </ChartCard>
  );
}

function Retention({ topics, focusTarget: target, gaps }: Props) {
  const data = retention(topics, gaps).map((p) => ({
    ...p,
    name: ROUND_LABELS[p.pass],
    percent: p.accuracy === null ? null : p.accuracy * 100,
  }));
  return (
    <ChartCard
      class="lg:col-span-3"
      title="Curva de retenção"
      question="As revisões estão funcionando? Acerto em cada passagem."
      empty={data.every((d) => d.percent === null) && 'Poucas questões por passagem para traçar a curva.'}
      table={{ head: ['Passagem', 'Questões', '% acerto'], rows: data.map((d) => [d.name, d.total, formatAccuracy(d.accuracy)]) }}
    >
      <ChartContainer config={{}} className="aspect-auto h-60 w-full">
        <LineChart ref={focusable} accessibilityLayer data={data} margin={{ top: 20, right: 16, bottom: 0, left: 0 }}>
          <CartesianGrid vertical={false} />
          <XAxis dataKey="name" tickLine={false} axisLine={false} interval={0} />
          <YAxis width={32} domain={[0, 100]} ticks={[0, 25, 50, 75, 100]} tickLine={false} axisLine={false} />
          <ReferenceLine y={target} stroke="var(--ok)" strokeDasharray="4 4" />
          <ChartTooltip
            content={tipOf<(typeof data)[number]>((d) => (
              <Tip title={d.name} lines={[d.accuracy === null ? 'poucas questões' : `${formatAccuracy(d.accuracy)} de acerto`, `${d.total} questões`, `meta ${target}%`]} />
            ))}
          />
          <Line
            dataKey="percent"
            type="monotone"
            stroke="var(--series)"
            strokeWidth={2}
            isAnimationActive={false}
            dot={({ key, cx, cy, value }: any) =>
              // The value is drawn with its dot: see the note in kit.tsx.
              typeof value === 'number' ? (
                <g key={key}>
                  <circle cx={cx} cy={cy} r={4} fill="var(--series)" />
                  <text x={cx} y={cy - 10} text-anchor="middle" class="fill-foreground">
                    {whole(value)}%
                  </text>
                </g>
              ) : (
                <g key={key} />
              )
            }
          />
        </LineChart>
      </ChartContainer>
    </ChartCard>
  );
}

/** A radar reads as a shape only with a handful of axes; past that it is a list of bars. */
const RADAR_AXES = [3, 8];

function Mastery({ rows, target, focus, today, gaps }: Props) {
  const list = mastery(rows, today, gaps);
  // Two shapes only when every subject has both; a missing one would be drawn as zero.
  const compare = list.every((m) => m.recent !== null && m.before !== null);
  const data = list.map((m) => ({
    id: m.row.id,
    name: m.row.name,
    total: m.row.total,
    now: m.now * 100,
    recent: (m.recent ?? 0) * 100,
    before: (m.before ?? 0) * 100,
    target: m.row.target ?? target,
  }));
  // With one target for all it is named and drawn across the bars; otherwise each subject shows its own.
  const shared = data.every((d) => d.target === data[0]?.target) ? (data[0]?.target ?? target) : null;
  const goal = shared === null ? 'a meta de cada disciplina' : `a meta de ${shared}%`;
  const radar = data.length >= RADAR_AXES[0] && data.length <= RADAR_AXES[1];
  const pct = (n: number) => `${whole(n)}%`;
  const tip = tipOf<(typeof data)[number]>((d) => (
    <Tip
      title={d.name}
      lines={[`${pct(d.now)} no total`, compare && `${pct(d.recent)} nos últimos 30 dias`, compare && `${pct(d.before)} antes`, `meta ${d.target}%`]}
    />
  ));
  const series = compare
    ? [
        { key: 'before', label: 'antes', color: 'var(--series-2)' },
        { key: 'recent', label: 'últimos 30 dias', color: 'var(--series)' },
      ]
    : [{ key: 'now', label: 'acerto', color: 'var(--series)' }];
  return (
    <ChartCard
      class="lg:col-span-4"
      title="Perfil de domínio"
      question={`Acerto por disciplina contra ${goal}.`}
      empty={data.length === 0 && 'Nenhuma disciplina medida ainda.'}
      table={{
        head: ['Disciplina', 'Total', ...(compare ? ['Antes', '30 dias'] : []), 'Meta'],
        rows: data.map((d) => [d.name, pct(d.now), ...(compare ? [pct(d.before), pct(d.recent)] : []), pct(d.target)]),
      }}
    >
      {radar ? (
        <ChartContainer config={{}} className="mx-auto aspect-auto h-72 w-full">
          <RadarChart ref={focusable} accessibilityLayer data={data} outerRadius="60%">
            <PolarGrid />
            <PolarAngleAxis dataKey="name" tickFormatter={short} />
            <PolarRadiusAxis domain={[0, 100]} tick={false} axisLine={false} />
            <ChartTooltip content={tip} />
            <Radar dataKey="target" stroke="var(--ok)" strokeDasharray="4 4" fill="none" isAnimationActive={false} />
            {series.map((s) => (
              <Radar
                key={s.key}
                dataKey={s.key}
                stroke={s.color}
                strokeWidth={2}
                fill={s.color}
                fillOpacity={0.14}
                isAnimationActive={false}
                dot={(props: any) => (
                  <circle key={props.key} cx={props.cx} cy={props.cy} r={data[props.index]?.id === focus ? 6 : 3} fill={s.color} />
                )}
              />
            ))}
          </RadarChart>
        </ChartContainer>
      ) : (
        <ChartContainer config={{}} className="aspect-auto w-full" style={{ height: `${data.length * (compare ? 36 : 28) + 24}px` }}>
          <BarChart ref={focusable} accessibilityLayer layout="vertical" data={data} margin={{ top: 0, right: 8, bottom: 0, left: 0 }} barGap={2}>
            <XAxis type="number" domain={[0, 100]} tickLine={false} axisLine={false} />
            <YAxis type="category" dataKey="name" width={120} tickLine={false} axisLine={false} interval={0} />
            {shared !== null && <ReferenceLine x={shared} stroke="var(--ok)" strokeDasharray="4 4" />}
            <ChartTooltip content={tip} />
            {series.map((s) => (
              <Bar key={s.key} dataKey={s.key} fill={s.color} radius={[0, 3, 3, 0]} isAnimationActive={false} />
            ))}
          </BarChart>
        </ChartContainer>
      )}
      <Legend items={[...series.map((s) => [s.color, s.label] as [string, string]), ...(radar || shared !== null ? [['var(--ok)', 'meta'] as [string, string]] : [])]} />
    </ChartCard>
  );
}

const STATES: Record<TopicState, { label: string; color: string }> = {
  done: { label: 'Concluídos', color: 'var(--series)' },
  ok: { label: 'Em dia', color: 'var(--ok)' },
  late: { label: 'Com atraso', color: 'var(--danger)' },
  new: { label: 'Não estudados', color: 'var(--line-strong)' },
};

function States({ topics, today, gaps }: Props) {
  const count = topicStates(topics, today, gaps);
  const data = TOPIC_STATES.map((s) => ({ name: STATES[s].label, value: count[s], fill: STATES[s].color }));
  return (
    <ChartCard
      class="lg:col-span-2"
      title="Estado dos assuntos"
      question="Quanto do conteúdo eu já cobri?"
      empty={topics.length === 0 && 'Nenhum assunto cadastrado.'}
    >
      <div class="relative">
        <ChartContainer config={{}} className="mx-auto aspect-auto h-52 w-full">
          <PieChart ref={focusable} accessibilityLayer>
            <ChartTooltip content={tipOf<(typeof data)[number]>((d) => <Tip title={d.name} lines={[`${d.value} de ${topics.length} assuntos`]} />)} />
            <Pie data={data} dataKey="value" nameKey="name" innerRadius="66%" outerRadius="92%" stroke="var(--panel)" strokeWidth={2} isAnimationActive={false} rootTabIndex={-1} />
          </PieChart>
        </ChartContainer>
        <p class="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span class="num text-2xl font-semibold"><SlidingNumber value={topics.length} /></span>
          <span class="text-xs text-fg-2">{topics.length === 1 ? 'assunto' : 'assuntos'}</span>
        </p>
      </div>
      <Legend items={data.map((d) => [d.fill, `${d.name} ${d.value}`])} />
    </ChartCard>
  );
}

export const Diagnosis = (props: Props) => (
  <div class="grid gap-4 lg:grid-cols-6">
    <Effort {...props} />
    <Retention {...props} />
    <Mastery {...props} />
    <States {...props} />
  </div>
);
