import { useContext } from 'preact/hooks';
import type { CycleItem } from '../domain/calc';
import { formatDecimal, formatMinutes } from '../domain/format';
import { common } from '../i18n/common';
import { messages } from '../i18n/locale';
import en from '../locales/en-US/components/CycleRing';
import pt from '../locales/pt-BR/components/CycleRing';
import { useDragOrder } from '../state/useDragOrder';
import { SubjectColors } from './SubjectMark';

const msg = messages(en, pt);

const RADIUS = 38;

/** A point of the drawing; the angle is in degrees, clockwise from the top. */
function at(angle: number, radius: number) {
  const rad = (angle * Math.PI) / 180;
  return `${50 + radius * Math.sin(rad)} ${50 - radius * Math.cos(rad)}`;
}

/** The study cycle as a ring: read clockwise from the top, each subject's slice is its share of the time. */
export function CycleRing({ items, onMove }: { items: CycleItem[]; onMove: (id: number, over: number) => void }) {
  const colors = useContext(SubjectColors);
  const drag = useDragOrder(items.map((i) => i.subject.id), onMove);
  if (items.length === 0) return <p class="py-10 text-center text-fg-3">{msg.empty}</p>;

  const minutes = items.reduce((sum, i) => sum + (i.allocated ?? 0), 0);
  // Before there are hours, the emphases alone give the shares.
  const weights = items.map((i) => (minutes > 0 ? i.allocated! : i.subject.emphasis));
  const total = weights.reduce((a, b) => a + b, 0);
  let turned = 0;
  const slices = items.map((item, i) => {
    const share = weights[i] / total;
    const from = turned;
    turned += share * 360;
    return { ...item, share, from, to: turned, name: item.subject.name, color: `var(--cat-${colors.get(item.subject.id) ?? 1})` };
  });

  return (
    <div class="mx-auto flex max-w-3xl flex-col items-center gap-6 sm:flex-row sm:items-start">
      <div class="relative w-full max-w-80 shrink-0">
        <svg viewBox="0 0 100 100" class="w-full" role="img" aria-label={msg.ring}>
          {slices.map(({ subject, from, to, color }, i) => {
            // A gap between neighbours, and never a whole turn, which an arc cannot draw.
            const gap = slices.length > 1 ? Math.min(0.8, (to - from) / 4) : 0;
            const start = from + gap;
            const end = Math.min(to - gap, start + 359.9);
            return (
              <g key={subject.id}>
                <path
                  d={`M${at(start, RADIUS)} A${RADIUS} ${RADIUS} 0 ${end - start > 180 ? 1 : 0} 1 ${at(end, RADIUS)}`}
                  fill="none"
                  stroke={color}
                  stroke-width="12"
                  data-slice={subject.name}
                />
                {/* A slice too thin for its number is still listed beside the ring. */}
                {to - from >= 10 && (
                  <text
                    x={at((from + to) / 2, 47.5).split(' ')[0]}
                    y={at((from + to) / 2, 47.5).split(' ')[1]}
                    text-anchor="middle"
                    dominant-baseline="central"
                    font-size="3.5"
                    fill="var(--fg-2)"
                    aria-hidden="true"
                  >
                    {i + 1}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
        <div class="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <p class="num text-2xl font-semibold">{minutes > 0 ? formatMinutes(minutes) : items.length}</p>
          <p class="text-xs text-fg-3">{minutes > 0 ? msg.perCycle : msg.subjects(items.length)}</p>
        </div>
      </div>

      <ol class="w-full min-w-0 divide-y divide-line" aria-label={msg.order}>
        {slices.map(({ subject, allocated, share, color }, i) => (
          <li
            key={subject.id}
            {...drag.item(subject.id)}
            class="flex items-center gap-2 py-2 [&[draggable=true]]:cursor-grab data-[dragged]:opacity-40 data-[drop=after]:shadow-[0_2px_var(--color-focus)] data-[drop=before]:shadow-[0_-2px_var(--color-focus)]"
          >
            <span class="num w-5 shrink-0 text-right text-xs text-fg-3">{i + 1}</span>
            <span class="size-3 shrink-0 rounded-full" style={{ background: color }} aria-hidden="true" />
            <span class="min-w-0 flex-1 break-words">{subject.name.trim() || common.noName}</span>
            <span class="num shrink-0 text-xs text-fg-2">
              {minutes > 0 && `${formatMinutes(allocated!)} · `}
              {formatDecimal(Math.round(share * 1000) / 10)}%
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}
