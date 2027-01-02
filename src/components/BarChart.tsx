import { Area, AreaChart, Bar as Column, BarChart as Chart, CartesianGrid, XAxis, YAxis } from 'recharts';
import { ChartContainer, ChartTooltip, type ChartConfig } from './ui/chart';
import { focusable } from './stats/kit';
import { localized, messages } from '../i18n/locale';
import en from '../locales/en-US/components/BarChart';
import pt from '../locales/pt-BR/components/BarChart';

const msg = messages(en, pt);

export interface Bar {
  key: string;
  value: number;
  /** Under the axis, when this bar is one of the labelled ones. */
  tick: string;
  /** Shown on hover and keyboard focus. */
  detail: string;
}

const config = localized(() => ({ value: { label: msg.questions, color: 'var(--series)' } }) satisfies ChartConfig);

const number = localized((locale) => new Intl.NumberFormat(locale));

const share = localized((locale) => new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 0 }));

/** A single series of columns on one baseline; the title around it says what is plotted. */
export function BarChart({ bars, label, cumulative, percent }: { bars: Bar[]; label: string; cumulative?: boolean; percent?: boolean }) {
  let sum = 0;
  const data = cumulative ? bars.map((b) => ({ ...b, sum: (sum += b.value) })) : bars;
  const tooltip = (
    <ChartTooltip
      content={({ active, payload }) => {
        if (!active || !payload?.[0]) return null;
        const datum = payload[0].payload as Bar & { sum?: number };
        return (
          <div class="num rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs shadow-xl" role="status">
            {datum.detail}
            {datum.sum !== undefined && <p class="text-fg-2">{msg.soFar(number().format(datum.sum))}</p>}
          </div>
        );
      }}
    />
  );
  const axes = [
    <CartesianGrid key="grid" vertical={false} />,
    <XAxis key="x" dataKey="key" tickLine={false} axisLine={false} minTickGap={24} tickFormatter={(key) => bars.find((b) => b.key === key)?.tick ?? ''} />,
    percent ? (
      // Ratios, up to the whole; a net score may go below zero.
      <YAxis key="y" width={44} tickLine={false} axisLine={false} domain={[(min: number) => Math.min(0, min), 1]} tickFormatter={(n) => share().format(n)} />
    ) : (
      <YAxis key="y" width={32} tickLine={false} axisLine={false} allowDecimals={false} tickFormatter={(n) => number().format(n)} />
    ),
  ];
  return (
    <figure aria-label={label}>
      <ChartContainer config={config()} className="aspect-auto h-52 w-full">
        {/* The accessibility layer makes the plot focusable and moves the tooltip with the arrow keys. */}
        {cumulative ? (
          <AreaChart ref={focusable} accessibilityLayer data={data} margin={{ top: 8, right: 0, bottom: 0, left: 0 }}>
            {axes}
            {tooltip}
            <Area dataKey="sum" type="stepAfter" stroke="var(--color-value)" strokeWidth={2} fill="var(--color-value)" fillOpacity={0.18} isAnimationActive={false} />
          </AreaChart>
        ) : (
          <Chart ref={focusable} accessibilityLayer data={data} margin={{ top: 8, right: 0, bottom: 0, left: 0 }} barCategoryGap={1}>
            {axes}
            {tooltip}
            <Column dataKey="value" fill="var(--color-value)" radius={[4, 4, 0, 0]} maxBarSize={24} minPointSize={(value) => (value ? 2 : 0)} isAnimationActive={false} />
          </Chart>
        )}
      </ChartContainer>
    </figure>
  );
}
