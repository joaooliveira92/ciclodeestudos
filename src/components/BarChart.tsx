import { Bar as Column, BarChart as Chart, CartesianGrid, XAxis, YAxis } from 'recharts';
import { ChartContainer, ChartTooltip, type ChartConfig } from './ui/chart';

export interface Bar {
  key: string;
  value: number;
  /** Under the axis, when this bar is one of the labelled ones. */
  tick: string;
  /** Shown on hover and keyboard focus. */
  detail: string;
}

const config = { value: { label: 'Questões', color: 'var(--series)' } } satisfies ChartConfig;

const number = new Intl.NumberFormat('pt-BR');

// Preact writes Recharts' `tabIndex` on the <svg> with that spelling, which SVG ignores.
const focusable = (svg: SVGSVGElement | null) => svg?.setAttribute('tabindex', '0');

/** A single series of columns on one baseline; the title around it says what is plotted. */
export function BarChart({ bars, label }: { bars: Bar[]; label: string }) {
  return (
    <figure aria-label={label}>
      <ChartContainer config={config} className="aspect-auto h-52 w-full">
        {/* The accessibility layer makes the plot focusable and moves the tooltip with the arrow keys. */}
        <Chart ref={focusable} accessibilityLayer data={bars} margin={{ top: 8, right: 0, bottom: 0, left: 0 }} barCategoryGap={1}>
          <CartesianGrid vertical={false} />
          <XAxis dataKey="key" tickLine={false} axisLine={false} minTickGap={24} tickFormatter={(key) => bars.find((b) => b.key === key)?.tick ?? ''} />
          <YAxis width={32} tickLine={false} axisLine={false} allowDecimals={false} tickFormatter={(n) => number.format(n)} />
          <ChartTooltip
            content={({ active, payload }) =>
              active && payload?.[0] ? (
                <div class="num rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs shadow-xl" role="status">
                  {(payload[0].payload as Bar).detail}
                </div>
              ) : null
            }
          />
          <Column dataKey="value" fill="var(--color-value)" radius={[4, 4, 0, 0]} maxBarSize={24} minPointSize={(value) => (value ? 2 : 0)} isAnimationActive={false} />
        </Chart>
      </ChartContainer>
    </figure>
  );
}
