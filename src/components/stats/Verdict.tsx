import { Bar, BarChart, Pie, PieChart, XAxis, YAxis } from 'recharts';
import { MIN_SAMPLE, nextSteps, projection, ranking, type SubjectRow } from '../../domain/analytics';
import { formatDecimal } from '../../domain/format';
import { formatAccuracy } from '../../domain/questions';
import { ChartContainer, ChartTooltip } from '../ui/chart';
import { ChartCard, focusable, Tip, tipOf } from './kit';
import { AccuracyTicker } from '../shadcn-space/number-ticker/number-ticker-04';
import { SlidingNumber } from '../SlidingNumber';
import { common } from '../../i18n/common';
import { messages } from '../../i18n/locale';

const msg = messages(
  {
    points: 'pontos',
    emphasis: 'de ênfase',
    projected: 'Nota projetada',
    projectedQuestion: 'Se a prova fosse hoje, quanto eu acertaria do que vale?',
    measureFirst: (min: number, byPoints: boolean) => `Medir primeiro: faltam disciplinas com ${min} questões${byPoints ? ' e pontos' : ''}.`,
    band: 'faixa de',
    to: 'a',
    of: 'de',
    measured: 'medidos',
    pt: 'pt',
    em: 'ênf.',
    noPoints: 'sem pontos',
    measure: 'medir primeiro',
    pointsAtStake: 'Pontos em jogo',
    emphasisAtStake: 'Ênfase em jogo',
    stakeQuestion: (goal: string) => `Onde há mais a ganhar? Valor × distância até ${goal}.`,
    eachTarget: 'a meta de cada disciplina',
    sharedTarget: (n: number) => `${n}% de acerto`,
    addSubjects: 'Cadastre as disciplinas do ciclo.',
    questions: 'Questões',
    percent: '% acerto',
    atStake: 'Em jogo',
    ratio: (share: string, correct: number, total: number) => `${share} · ${correct} de ${total} questões`,
    noPointsSet: 'sem pontos cadastrados',
    worth: (value: string, byPoints: boolean) => `vale ${value}${byPoints ? ' pontos' : ' de ênfase'}`,
    target: (n: number) => `meta ${n}%`,
    inPlay: (label: string) => `em jogo: ${label}`,
    steps: 'Próximos passos',
    stepsQuestion: 'A fila acima, transformada em trabalho.',
    allDone: 'Na meta e sem atrasos. Mantenha as revisões.',
    doLate: (n: number) => `faça ${n === 1 ? 'a revisão atrasada' : `as ${n} revisões atrasadas`}`,
    solve: (n: number) => `resolva mais ${n === 1 ? '1 questão' : `${n} questões`} para medir`,
    setPoints: 'informe os pontos da disciplina para medir',
    block: 'faça um bloco de 30 questões',
    upTo: 'até',
    openOf: (name: string) => `Abrir questões de ${name}`,
    open: 'Abrir →',
  },
  {
    points: 'points',
    emphasis: 'emphasis',
    projected: 'Projected score',
    projectedQuestion: 'If the exam were today, how much of what counts would I get right?',
    measureFirst: (min: number, byPoints: boolean) => `Measure first: no subject has ${min} questions${byPoints ? ' and points' : ''} yet.`,
    band: 'range from',
    to: 'to',
    of: 'of',
    measured: 'measured',
    pt: 'pt',
    em: 'emph.',
    noPoints: 'no points',
    measure: 'measure first',
    pointsAtStake: 'Points at stake',
    emphasisAtStake: 'Emphasis at stake',
    stakeQuestion: (goal: string) => `Where is there most to gain? Value × distance to ${goal}.`,
    eachTarget: 'each subject’s target',
    sharedTarget: (n: number) => `${n}% correct`,
    addSubjects: 'Add the subjects of the cycle.',
    questions: 'Questions',
    percent: '% correct',
    atStake: 'At stake',
    ratio: (share: string, correct: number, total: number) => `${share} · ${correct} of ${total} questions`,
    noPointsSet: 'no points set',
    worth: (value: string, byPoints: boolean) => `worth ${value}${byPoints ? ' points' : ' of emphasis'}`,
    target: (n: number) => `target ${n}%`,
    inPlay: (label: string) => `at stake: ${label}`,
    steps: 'Next steps',
    stepsQuestion: 'The queue above, turned into work.',
    allDone: 'On target with nothing late. Keep up the reviews.',
    doLate: (n: number) => `do ${n === 1 ? 'the late review' : `the ${n} late reviews`}`,
    solve: (n: number) => `answer ${n} more ${n === 1 ? 'question' : 'questions'} to measure`,
    setPoints: 'enter the subject’s points to measure it',
    block: 'do a block of 30 questions',
    upTo: 'up to',
    openOf: (name: string) => `Open the questions of ${name}`,
    open: 'Open →',
  },
);

export interface VerdictProps {
  rows: SubjectRow[];
  byPoints: boolean;
  target: number;
  focus: number | null;
  onFocus: (id: number | null) => void;
}

const one = (n: number) => formatDecimal(Math.round(n * 10) / 10);

function Gauge({ rows, byPoints, focus }: VerdictProps) {
  const shown = focus === null ? rows : rows.filter((r) => r.id === focus);
  const p = projection(shown);
  const unit = byPoints ? msg.points : msg.emphasis;
  const arc = (values: number[], fills: string[], inner: string, outer: string) => (
    <Pie
      data={values.map((value, i) => ({ value, fill: fills[i] }))}
      dataKey="value"
      startAngle={180}
      endAngle={0}
      cy="90%"
      innerRadius={inner}
      outerRadius={outer}
      stroke="none"
      isAnimationActive={false}
      rootTabIndex={-1}
    />
  );
  return (
    <ChartCard
      class="max-lg:-order-2 lg:col-span-2"
      title={msg.projected}
      question={msg.projectedQuestion}
      empty={!p && msg.measureFirst(MIN_SAMPLE, byPoints)}
    >
      {p && (
        <div data-projection>
          <ChartContainer config={{}} className="mx-auto aspect-auto h-36 w-full max-w-72" aria-hidden="true">
            <PieChart>
              {arc([p.score, 1 - p.score], ['var(--series)', 'var(--line)'], '105%', '130%')}
              {arc([p.low, p.high - p.low, 1 - p.high], ['transparent', 'var(--tier-1)', 'transparent'], '134%', '140%')}
            </PieChart>
          </ChartContainer>
          <p class="-mt-9 text-center text-3xl font-semibold"><AccuracyTicker ratio={p.score} /></p>
          <p class="num mt-2 text-center text-xs text-fg-2">
            {msg.band} <SlidingNumber value={formatAccuracy(p.low)} /> {msg.to} <SlidingNumber value={formatAccuracy(p.high)} />
          </p>
          <p class="num text-center text-xs text-fg-3">
            <SlidingNumber value={one(p.measuredValue)} /> {msg.of} <SlidingNumber value={one(p.totalValue)} /> {unit} {msg.measured}
          </p>
        </div>
      )}
    </ChartCard>
  );
}

function Stake({ rows, byPoints, target, focus, onFocus }: VerdictProps) {
  const unit = byPoints ? msg.pt : msg.em;
  const data = ranking(rows, target).map(({ row, stake }) => ({
    row,
    name: row.name,
    stake: stake ?? 0,
    label: stake === null ? (row.value === null ? msg.noPoints : msg.measure) : `${one(stake)} ${unit}`,
  }));
  return (
    <ChartCard
      class="lg:col-span-4"
      title={byPoints ? msg.pointsAtStake : msg.emphasisAtStake}
      question={msg.stakeQuestion(rows.some((r) => r.target !== null) ? msg.eachTarget : msg.sharedTarget(target))}
      empty={rows.length === 0 && msg.addSubjects}
      table={{
        head: [common.subject, msg.questions, msg.percent, msg.atStake],
        rows: data.map((d) => [d.name, d.row.total, formatAccuracy(d.row.accuracy), d.label]),
      }}
    >
      <ChartContainer config={{}} className="aspect-auto w-full" style={{ height: `${data.length * 32 + 8}px` }}>
        <BarChart ref={focusable} accessibilityLayer layout="vertical" data={data} margin={{ top: 0, right: 92, bottom: 0, left: 0 }}>
          <XAxis type="number" hide />
          <YAxis type="category" dataKey="name" width={120} tickLine={false} axisLine={false} interval={0} />
          <ChartTooltip
            content={tipOf<(typeof data)[number]>(({ row, label }) => (
              <Tip
                title={row.name}
                lines={[
                  msg.ratio(formatAccuracy(row.accuracy), row.correct, row.total),
                  row.value === null ? msg.noPointsSet : msg.worth(one(row.value), byPoints),
                  msg.target(row.target ?? target),
                  msg.inPlay(label),
                ]}
              />
            ))}
          />
          <Bar
            dataKey="stake"
            radius={[0, 4, 4, 0]}
            barSize={14}
            isAnimationActive={false}
            class="cursor-pointer"
            onClick={(d: { payload?: { row: SubjectRow } }) => onFocus(d.payload!.row.id === focus ? null : d.payload!.row.id)}
            shape={(props: any) => (
              // The label is drawn here: see the note in kit.tsx.
              <g>
                <rect x={props.x} y={props.y} width={props.width} height={props.height} rx={3} fill="var(--series)" opacity={focus === null || props.payload.row.id === focus ? 1 : 0.3} />
                <text x={props.x + props.width + 6} y={props.y + props.height / 2} dominant-baseline="central" class="fill-foreground">
                  {props.payload.label}
                </text>
              </g>
            )}
          />
        </BarChart>
      </ChartContainer>
    </ChartCard>
  );
}

function Steps({ rows, byPoints, target, focus }: VerdictProps) {
  const steps = nextSteps(focus === null ? rows : rows.filter((r) => r.id === focus), target);
  return (
    <ChartCard
      class="max-lg:-order-1 lg:col-span-6"
      title={msg.steps}
      question={msg.stepsQuestion}
      empty={steps.length === 0 && (rows.length ? msg.allDone : msg.addSubjects)}
    >
      <ol class="divide-y divide-line" data-steps>
        {steps.map(({ row, stake, kind }, i) => (
          <li key={row.id} class="flex flex-wrap items-baseline gap-x-2 py-2 text-[13px]">
            <span class="font-semibold">
              {i + 1}. {row.name}
            </span>
            <span class="text-fg-2">
              {kind === 'late'
                ? msg.doLate(row.late)
                : kind === 'points'
                  ? msg.setPoints
                  : kind === 'measure'
                    ? msg.solve(MIN_SAMPLE - row.total)
                    : msg.block}
            </span>
            {!!stake && (
              <span class="num rounded border border-line-strong px-1.5 text-[11px] text-fg-2">
                {msg.upTo} {one(stake)} {byPoints ? msg.pt : msg.em}
              </span>
            )}
            <a class="ml-auto text-fg-2 hover:text-fg" href={`#questoes/${row.id}`} aria-label={msg.openOf(row.name)}>
              {msg.open}
            </a>
          </li>
        ))}
      </ol>
    </ChartCard>
  );
}

export const Verdict = (props: VerdictProps) => (
  <div class="grid gap-4 lg:grid-cols-6">
    <Gauge {...props} />
    <Stake {...props} />
    <Steps {...props} />
  </div>
);
