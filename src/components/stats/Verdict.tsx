import { Bar, BarChart, Pie, PieChart, XAxis, YAxis } from 'recharts';
import { MIN_SAMPLE, nextSteps, projection, ranking, type SubjectRow } from '../../domain/analytics';
import { formatDecimal } from '../../domain/format';
import { formatAccuracy } from '../../domain/questions';
import { ChartContainer, ChartTooltip } from '../ui/chart';
import { ChartCard, focusable, Tip, tipOf } from './kit';
import { AccuracyTicker } from '../shadcn-space/number-ticker/number-ticker-04';
import { SlidingNumber } from '../SlidingNumber';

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
  const unit = byPoints ? 'pontos' : 'de ênfase';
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
      title="Nota projetada"
      question="Se a prova fosse hoje, quanto eu acertaria do que vale?"
      empty={!p && `Medir primeiro: faltam disciplinas com ${MIN_SAMPLE} questões${byPoints ? ' e pontos' : ''}.`}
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
            faixa de <SlidingNumber value={formatAccuracy(p.low)} /> a <SlidingNumber value={formatAccuracy(p.high)} />
          </p>
          <p class="num text-center text-xs text-fg-3">
            <SlidingNumber value={one(p.measuredValue)} /> de <SlidingNumber value={one(p.totalValue)} /> {unit} medidos
          </p>
        </div>
      )}
    </ChartCard>
  );
}

function Stake({ rows, byPoints, target, focus, onFocus }: VerdictProps) {
  const unit = byPoints ? 'pt' : 'ênf.';
  const data = ranking(rows, target).map(({ row, stake }) => ({
    row,
    name: row.name,
    stake: stake ?? 0,
    label: stake === null ? (row.value === null ? 'sem pontos' : 'medir primeiro') : `${one(stake)} ${unit}`,
  }));
  return (
    <ChartCard
      class="lg:col-span-4"
      title={byPoints ? 'Pontos em jogo' : 'Ênfase em jogo'}
      question={`Onde há mais a ganhar? Valor × distância até ${rows.some((r) => r.target !== null) ? 'a meta de cada disciplina' : `${target}% de acerto`}.`}
      empty={rows.length === 0 && 'Cadastre as disciplinas do ciclo.'}
      table={{
        head: ['Disciplina', 'Questões', '% acerto', 'Em jogo'],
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
                  `${formatAccuracy(row.accuracy)} · ${row.correct} de ${row.total} questões`,
                  row.value === null ? 'sem pontos cadastrados' : `vale ${one(row.value)}${byPoints ? ' pontos' : ' de ênfase'}`,
                  `meta ${row.target ?? target}%`,
                  `em jogo: ${label}`,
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
      title="Próximos passos"
      question="A fila acima, transformada em trabalho."
      empty={steps.length === 0 && (rows.length ? 'Na meta e sem atrasos. Mantenha as revisões.' : 'Cadastre as disciplinas do ciclo.')}
    >
      <ol class="divide-y divide-line" data-steps>
        {steps.map(({ row, stake, kind }, i) => (
          <li key={row.id} class="flex flex-wrap items-baseline gap-x-2 py-2 text-[13px]">
            <span class="font-semibold">
              {i + 1}. {row.name}
            </span>
            <span class="text-fg-2">
              {kind === 'late'
                ? `faça ${row.late === 1 ? 'a revisão atrasada' : `as ${row.late} revisões atrasadas`}`
                : kind === 'measure'
                  ? `resolva mais ${MIN_SAMPLE - row.total} questões para medir`
                  : 'faça um bloco de 30 questões'}
            </span>
            {!!stake && (
              <span class="num rounded border border-line-strong px-1.5 text-[11px] text-fg-2">
                até {one(stake)} {byPoints ? 'pt' : 'ênf.'}
              </span>
            )}
            <a class="ml-auto text-fg-2 hover:text-fg" href={`#questoes/${row.id}`} aria-label={`Abrir questões de ${row.name}`}>
              Abrir →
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
