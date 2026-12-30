import { useState } from 'preact/hooks';

export interface Bar {
  key: string;
  value: number;
  /** Under the axis, when this bar is one of the labelled ones. */
  tick: string;
  /** Shown on hover and focus, and read by screen readers. */
  detail: string;
}

/** Rounds up to 1, 2 or 5 times a power of ten, so the gridlines fall on clean numbers. */
function niceMax(value: number) {
  const power = 10 ** Math.floor(Math.log10(Math.max(value, 10)));
  return [1, 2, 5, 10].map((m) => m * power).find((m) => m >= value)!;
}

const number = new Intl.NumberFormat('pt-BR');

/** A single series of columns on one baseline; the title around it says what is plotted. */
export function BarChart({ bars, label }: { bars: Bar[]; label: string }) {
  const [active, setActive] = useState<number | null>(null);
  const max = niceMax(Math.max(0, ...bars.map((b) => b.value)));
  const every = Math.ceil(bars.length / 6);
  const current = active === null ? undefined : bars[active];

  return (
    <figure aria-label={label} onMouseLeave={() => setActive(null)}>
      <p class="num mb-2 h-4 text-xs text-fg-2" role="status">
        {current?.detail}
      </p>
      <div class="flex gap-2">
        <div class="num flex h-48 w-6 shrink-0 flex-col justify-between text-right text-[10px] leading-none text-fg-3" aria-hidden="true">
          <span>{number.format(max)}</span>
          <span>{number.format(max / 2)}</span>
          <span>0</span>
        </div>
        <div class="relative h-48 min-w-0 flex-1">
          <div class="pointer-events-none absolute inset-0 flex flex-col justify-between" aria-hidden="true">
            <span class="h-px bg-line" />
            <span class="h-px bg-line" />
            <span class="h-px bg-line-strong" />
          </div>
          <ul class="relative flex h-full items-stretch gap-px sm:gap-0.5">
            {bars.map((bar, i) => (
              // The whole slot is the hit target, not just the column.
              <li
                key={bar.key}
                class="flex min-w-0 flex-1 items-end justify-center outline-offset-0 hover:bg-surface focus:bg-surface"
                tabIndex={bar.value > 0 ? 0 : -1}
                aria-label={bar.detail}
                data-value={bar.value}
                onMouseEnter={() => setActive(i)}
                onFocus={() => setActive(i)}
                onBlur={() => setActive(null)}
              >
                {bar.value > 0 && (
                  <span class="block w-full max-w-6 rounded-t-[4px] bg-series" style={{ height: `${(bar.value / max) * 100}%`, minHeight: '2px' }} />
                )}
              </li>
            ))}
          </ul>
        </div>
      </div>
      {/* Each label starts where its column's slot does; the margin matches the value axis. */}
      <div class="num relative mt-1 ml-8 h-4 text-[10px] text-fg-3" aria-hidden="true">
        {bars.map(
          (bar, i) =>
            // A label starting in the last tenth would spill past the plot.
            i % every === 0 &&
            i <= bars.length * 0.9 && (
              <span key={bar.key} class="absolute whitespace-nowrap" style={{ left: `${(i / bars.length) * 100}%` }}>
                {bar.tick}
              </span>
            ),
        )}
      </div>
    </figure>
  );
}
