import { Coffee } from 'lucide-preact';
import { useRef, useState } from 'preact/hooks';
import type { Day } from '../db/types';
import { blockScale, weekdayNames, weekdayShortNames } from '../domain/calendar';
import { formatForInput } from '../domain/format';
import { clampHours, commitHours } from '../domain/parse';
import { CommitInput } from './CommitInput';
import { hoursLabel } from './HourControls';
import { messages } from '../i18n/locale';
import en from '../locales/en-US/components/AvailabilityPanel';
import pt from '../locales/pt-BR/components/AvailabilityPanel';

const msg = messages(en, pt);

interface Props {
  days: Day[];
  today: number;
  onChange: (dayIndex: number, hours: number) => void;
}

/**
 * The week as seven bars. A click sets a day's hours and a mouse drag paints across days, in half
 * hours. A pointer shortcut only: the number above each bar is the keyboard and screen reader control.
 */
export function WeekChart({ days, today, onChange }: Props) {
  const tracks = useRef<(HTMLDivElement | null)[]>([]);
  /** The scale held for the length of a drag, so the bars don't move under the pointer. */
  const [held, setHeld] = useState<number | null>(null);
  /** The value a click would set, under the pointer. */
  const [hover, setHover] = useState<{ day: number; hours: number } | null>(null);
  const pointer = useRef('mouse');
  const scale = held ?? blockScale(days);

  const pick = (e: MouseEvent) => {
    const rects = tracks.current.map((t) => t!.getBoundingClientRect());
    // The last column starting left of the pointer, so the gaps between bars don't drop a drag.
    const day = Math.max(0, rects.filter((r) => e.clientX >= r.left).length - 1);
    const { bottom, height } = rects[day];
    return { day, hours: clampHours(Math.round(Math.min(1, Math.max(0, (bottom - e.clientY) / height)) * scale * 2) / 2) };
  };
  const set = ({ day, hours }: { day: number; hours: number }) => {
    if (days[day].net_hours !== hours) onChange(day, hours);
  };

  return (
    <ul class="grid grid-cols-7 gap-1 px-3 pt-4 pb-3 sm:gap-2 sm:px-5">
      {days.map((day) => {
        const name = weekdayNames()[day.day_index];
        const isToday = day.day_index === today;
        const ghost = hover?.day === day.day_index ? hover.hours : null;
        const height = (hours: number) => `${Math.min(1, hours / scale) * 100}%`;
        return (
          <li key={day.day_index} data-day={day.day_index} class="flex min-w-0 flex-col items-center gap-2" style={{ '--col': day.day_index }}>
            <div
              class="w-full"
              onKeyDown={(e) => {
                const step = e.key === 'ArrowUp' ? 0.5 : e.key === 'ArrowDown' ? -0.5 : 0;
                // Leaves a number being typed alone.
                if (!step || (e.target as HTMLInputElement).value !== formatForInput(day.net_hours)) return;
                e.preventDefault();
                onChange(day.day_index, clampHours(day.net_hours + step));
              }}
            >
              <CommitInput
                id={`day-${day.day_index}`}
                class={`num h-9 w-full min-w-0 rounded-md border border-transparent bg-transparent text-center text-lg font-semibold hover:border-line-strong focus:border-line-strong focus:bg-canvas pointer-coarse:h-11 ${day.net_hours === 0 ? 'text-fg-3' : 'text-fg'}`}
                inputMode="decimal"
                aria-label={msg.netHours(name)}
                value={formatForInput(day.net_hours)}
                onCommit={(raw) => {
                  const hours = commitHours(raw);
                  if (hours !== undefined) onChange(day.day_index, hours);
                }}
              />
            </div>
            <div
              ref={(el) => {
                tracks.current[day.day_index] = el;
              }}
              class={`week-track relative h-40 w-full cursor-ns-resize overflow-hidden rounded-lg border bg-surface ${day.net_hours === 0 ? 'border-dashed border-line-strong' : 'border-line'}`}
              style={{ '--hour': `${100 / scale}%` }}
              aria-hidden="true"
              data-track={name}
              onPointerDown={(e) => {
                pointer.current = e.pointerType;
                // A finger scrolls the page from here, so it only taps.
                if (e.button !== 0 || e.pointerType === 'touch') return;
                e.preventDefault();
                (document.activeElement as HTMLElement | null)?.blur();
                e.currentTarget.setPointerCapture(e.pointerId);
                setHeld(scale);
                const next = pick(e);
                setHover(next);
                set(next);
              }}
              onPointerMove={(e) => {
                if (e.pointerType === 'touch') return;
                const next = pick(e);
                setHover(next);
                if (held !== null) set(next);
              }}
              onPointerLeave={() => setHover(null)}
              onLostPointerCapture={() => setHeld(null)}
              onClick={(e) => {
                if (pointer.current === 'touch') set(pick(e));
              }}
            >
              <div class="week-bar absolute inset-x-0 bottom-0 bg-fg" style={{ height: height(day.net_hours) }} />
              {day.net_hours === 0 && <Coffee size={16} class="absolute inset-x-0 bottom-3 mx-auto text-fg-3" />}
              {ghost !== null && ghost !== day.net_hours && (
                <div class="pointer-events-none absolute inset-x-0 bottom-0 border-t-2 border-fg bg-fg/15" style={{ height: height(ghost) }} />
              )}
              {ghost !== null && (
                <span class="num pointer-events-none absolute inset-x-0 top-1.5 mx-auto w-fit rounded bg-canvas px-1 text-[11px] text-fg">{hoursLabel(ghost)}</span>
              )}
            </div>
            <label
              for={`day-${day.day_index}`}
              class={`rounded-full px-1.5 text-xs ${isToday ? 'bg-fg font-medium text-canvas' : 'text-fg-2'}`}
              title={isToday ? msg.today(name) : name}
            >
              {weekdayShortNames()[day.day_index]}
            </label>
          </li>
        );
      })}
    </ul>
  );
}
