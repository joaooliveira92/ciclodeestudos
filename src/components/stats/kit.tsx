/** What every chart panel of the statistics page is built from. */
import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import { messages } from '../../i18n/locale';
import en from '../../locales/en-US/components/stats/kit';
import pt from '../../locales/pt-BR/components/stats/kit';

const msg = messages(en, pt);

/*
 * No element children inside a series (<LabelList>, <Cell>): Recharts keeps them in its store, which
 * freezes what it holds, and Preact writes on its elements. Draw with `shape` or `dot` functions.
 */

// Preact writes Recharts' `tabIndex` on the <svg> with that spelling, which SVG ignores.
export const focusable = (svg: SVGSVGElement | null) => svg?.setAttribute('tabindex', '0');

export interface Table {
  head: string[];
  rows: (string | number)[][];
}

interface Props {
  title: string;
  /** The question the panel answers. */
  question: string;
  /** Said instead of the chart when there is nothing to draw. */
  empty?: string | false;
  /** The same figures, for reading without the chart. */
  table?: Table;
  class?: string;
  /** Controls kept in place whether the chart, its table or `empty` is showing. */
  above?: ComponentChildren;
  below?: ComponentChildren;
  children: ComponentChildren;
}

export function ChartCard({ title, question, empty, table, class: className = '', above, below, children }: Props) {
  const [asTable, setAsTable] = useState(false);
  return (
    <section class={`panel flex min-w-0 flex-col p-4 ${className}`} aria-label={title}>
      <div class="flex items-start justify-between gap-3">
        <div class="min-w-0">
          <h3 class="font-semibold">{title}</h3>
          <p class="mt-0.5 text-xs text-fg-2">{question}</p>
        </div>
        {table && !empty && (
          <button type="button" class="btn h-7! shrink-0 px-2! text-[11px]!" aria-pressed={asTable} onClick={() => setAsTable(!asTable)}>
            {msg.table}
          </button>
        )}
      </div>
      {above}
      {empty ? (
        <p class="my-auto py-8 text-center text-fg-3">{empty}</p>
      ) : asTable && table ? (
        <div class="mt-3 max-h-72 overflow-auto">
          <table class="w-full text-[13px]">
            <thead>
              <tr class="border-b border-line text-[11px] text-fg-3">
                {table.head.map((h, i) => (
                  <th key={h} scope="col" class={`px-2 py-1.5 font-medium ${i ? 'text-right' : 'text-left'}`}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody class="divide-y divide-line">
              {table.rows.map((row, i) => (
                <tr key={i}>
                  {row.map((cell, j) => (
                    <td key={j} class={`px-2 py-1.5 ${j ? 'num text-right' : ''}`}>
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div class="mt-3 min-w-0">{children}</div>
      )}
      {below}
    </section>
  );
}

/** The one tooltip of the page: what is pointed at, then the figures behind it. */
export const Tip = ({ title, lines }: { title: string; lines: (string | false)[] }) => (
  <div class="num rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs shadow-xl" role="status">
    <p class="font-medium">{title}</p>
    {lines.map((line) => line && <p key={line} class="text-fg-2">{line}</p>)}
  </div>
);

/** A Recharts tooltip over the datum under the pointer. */
export const tipOf =
  <T,>(render: (datum: T) => ComponentChildren) =>
  ({ active, payload }: { active?: boolean; payload?: readonly { payload?: unknown }[] }) =>
    active && payload?.[0] ? <>{render(payload[0].payload as T)}</> : null;

export const Legend = ({ items }: { items: [color: string, label: string][] }) => (
  <ul class="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-fg-2">
    {items.map(([color, label]) => (
      <li key={label} class="flex items-center gap-1.5">
        <span class="size-2 rounded-[2px]" style={{ background: color }} aria-hidden="true" />
        {label}
      </li>
    ))}
  </ul>
);

/** With no subject chosen, every one is in focus. */
export const inFocus = (focus: number[], id: number) => focus.length === 0 || focus.includes(id);

/** A click on a subject's bar narrows to it alone; on the only one chosen, it goes back to all. */
export const toggled = (focus: number[], id: number) => (focus.length === 1 && focus[0] === id ? [] : [id]);
