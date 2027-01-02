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
import { formatAccuracy, roundLabels } from '../../domain/questions';
import { ChartContainer, ChartTooltip } from '../ui/chart';
import { ChartCard, focusable, inFocus, Legend, Tip, tipOf, toggled } from './kit';
import { SlidingNumber } from '../SlidingNumber';
import { common } from '../../i18n/common';
import { localized, messages } from '../../i18n/locale';
import en from '../../locales/en-US/components/stats/Diagnosis';
import pt from '../../locales/pt-BR/components/stats/Diagnosis';

const msg = messages(en, pt);

interface Props {
  rows: SubjectRow[];
  /** The topics in focus: all of them, or one subject's. */
  topics: QuestionTopic[];
  byPoints: boolean;
  target: number;
  /** The target of the one subject in focus, or the general one. */
  focusTarget: number;
  /** The subjects in focus; none means all. */
  focus: number[];
  onFocus: (ids: number[]) => void;
  today: string;
  gaps: number[];
}

const whole = (n: number) => Math.round(n);
const short = (name: string) => (name.length > 11 ? `${name.slice(0, 10)}…` : name);

function Effort({ rows, byPoints, focus, onFocus, gaps }: Props) {
  const data = effortGap(rows).map((g) => ({
    ...g,
    name: g.row.name,
    label: `${g.gap > 0 ? '+' : ''}${whole(g.gap)}`,
  }));
  const what = byPoints ? msg.ofPoints : msg.ofEmphasis;
  const reach = Math.max(10, ...data.map((d) => Math.abs(d.gap)));
  return (
    <ChartCard
      class={gaps.length > 0 ? 'lg:col-span-3' : 'lg:col-span-6'}
      title={msg.effort}
      question={msg.effortQuestion(what)}
      empty={data.length === 0 && msg.effortEmpty}
      table={{
        head: [common.subject, msg.shareOfQuestions, msg.share(what), msg.difference],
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
              <Tip title={d.name} lines={[msg.ofQuestions(formatAccuracy(d.questions)), msg.valueOf(formatAccuracy(d.value), what)]} />
            ))}
          />
          <Bar
            dataKey="gap"
            barSize={14}
            isAnimationActive={false}
            class="cursor-pointer"
            onClick={(d: { payload?: { row: SubjectRow } }) => onFocus(toggled(focus, d.payload!.row.id))}
            shape={(props: any) => {
              const left = Math.min(props.x, props.x + props.width);
              const width = Math.abs(props.width);
              const over = props.payload.gap > 0;
              return (
                <g opacity={inFocus(focus, props.payload.row.id) ? 1 : 0.3}>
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
      <Legend items={[['var(--series)', msg.moreEffort], ['var(--series-2)', msg.moreValue]]} />
    </ChartCard>
  );
}

function Retention({ topics, focusTarget: target, gaps }: Props) {
  const data = retention(topics, gaps).map((p) => ({
    ...p,
    name: roundLabels()[p.pass],
    percent: p.accuracy === null ? null : p.accuracy * 100,
  }));
  return (
    <ChartCard
      class="lg:col-span-3"
      title={msg.retention}
      question={msg.retentionQuestion}
      empty={data.every((d) => d.percent === null) && msg.retentionEmpty}
      table={{ head: [msg.pass, msg.questions, msg.percent], rows: data.map((d) => [d.name, d.total, formatAccuracy(d.accuracy)]) }}
    >
      <ChartContainer config={{}} className="aspect-auto h-60 w-full">
        <LineChart ref={focusable} accessibilityLayer data={data} margin={{ top: 20, right: 16, bottom: 0, left: 0 }}>
          <CartesianGrid vertical={false} />
          <XAxis dataKey="name" tickLine={false} axisLine={false} interval={0} />
          <YAxis width={32} domain={[0, 100]} ticks={[0, 25, 50, 75, 100]} tickLine={false} axisLine={false} />
          <ReferenceLine y={target} stroke="var(--ok)" strokeDasharray="4 4" />
          <ChartTooltip
            content={tipOf<(typeof data)[number]>((d) => (
              <Tip title={d.name} lines={[d.accuracy === null ? msg.fewQuestions : msg.ofAccuracy(formatAccuracy(d.accuracy)), msg.nQuestions(d.total), msg.target(target)]} />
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
  const goal = shared === null ? msg.eachTarget : msg.sharedTarget(shared);
  const radar = data.length >= RADAR_AXES[0] && data.length <= RADAR_AXES[1];
  const pct = (n: number) => `${whole(n)}%`;
  const tip = tipOf<(typeof data)[number]>((d) => (
    <Tip
      title={d.name}
      lines={[msg.inTotal(pct(d.now)), compare && msg.recentShare(pct(d.recent)), compare && msg.beforeShare(pct(d.before)), msg.target(d.target)]}
    />
  ));
  const series = compare
    ? [
        { key: 'before', label: msg.before, color: 'var(--series-2)' },
        { key: 'recent', label: msg.recent, color: 'var(--series)' },
      ]
    : [{ key: 'now', label: msg.accuracy, color: 'var(--series)' }];
  return (
    <ChartCard
      class={gaps.length > 0 ? 'lg:col-span-4' : 'lg:col-span-6'}
      title={msg.mastery}
      question={msg.masteryQuestion(goal)}
      empty={data.length === 0 && msg.masteryEmpty}
      table={{
        head: [common.subject, msg.total, ...(compare ? [msg.beforeHead, msg.days30] : []), msg.targetHead],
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
                  <circle key={props.key} cx={props.cx} cy={props.cy} r={focus.includes(data[props.index]?.id) ? 6 : 3} fill={s.color} />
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
      <Legend items={[...series.map((s) => [s.color, s.label] as [string, string]), ...(radar || shared !== null ? [['var(--ok)', msg.targetLegend] as [string, string]] : [])]} />
    </ChartCard>
  );
}

const STATES = localized((): Record<TopicState, { label: string; color: string }> => ({
  done: { label: msg.states.done, color: 'var(--series)' },
  ok: { label: msg.states.ok, color: 'var(--ok)' },
  late: { label: msg.states.late, color: 'var(--danger)' },
  new: { label: msg.states.new, color: 'var(--line-strong)' },
}));

function States({ topics, today, gaps }: Props) {
  const count = topicStates(topics, today, gaps);
  const data = TOPIC_STATES.map((s) => ({ name: STATES()[s].label, value: count[s], fill: STATES()[s].color }));
  return (
    <ChartCard
      class="lg:col-span-2"
      title={msg.statesTitle}
      question={msg.statesQuestion}
      empty={topics.length === 0 && msg.statesEmpty}
    >
      <div class="relative">
        <ChartContainer config={{}} className="mx-auto aspect-auto h-52 w-full">
          <PieChart ref={focusable} accessibilityLayer>
            <ChartTooltip content={tipOf<(typeof data)[number]>((d) => <Tip title={d.name} lines={[msg.ofTopics(d.value, topics.length)]} />)} />
            <Pie data={data} dataKey="value" nameKey="name" innerRadius="66%" outerRadius="92%" stroke="var(--panel)" strokeWidth={2} isAnimationActive={false} rootTabIndex={-1} />
          </PieChart>
        </ChartContainer>
        <p class="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span class="num text-2xl font-semibold"><SlidingNumber value={topics.length} /></span>
          <span class="text-xs text-fg-2">{topics.length === 1 ? msg.topic : msg.topics}</span>
        </p>
      </div>
      <Legend items={data.map((d) => [d.fill, `${d.name} ${d.value}`])} />
    </ChartCard>
  );
}

export const Diagnosis = (props: Props) => (
  <div class="grid gap-4 lg:grid-cols-6">
    <Effort {...props} />
    {props.gaps.length > 0 && <Retention {...props} />}
    <Mastery {...props} />
    {props.gaps.length > 0 && <States {...props} />}
  </div>
);
