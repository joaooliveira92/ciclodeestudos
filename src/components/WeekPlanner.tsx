import { useRef } from 'preact/hooks';
import type { Day } from '../db/types';
import { blockScale, weekdayNames, weekdayShortNames } from '../domain/calendar';
import { formatForInput } from '../domain/format';
import { commitHours } from '../domain/parse';
import { CommitInput } from './CommitInput';
import { hoursLabel } from './HourControls';
import { messages } from '../i18n/locale';
import en from '../locales/en-US/components/AvailabilityPanel';
import pt from '../locales/pt-BR/components/AvailabilityPanel';

const msg = messages(en, pt);

/** What a day comes back with when it had no hours before it was turned off. */
const DEFAULT_HOURS = 2;

interface Props {
  days: Day[];
  today: number;
  onChange: (dayIndex: number, hours: number) => void;
}

/** One row a day: its name turns it on and off, the track is dragged, the number is typed. */
export function WeekPlanner({ days, today, onChange }: Props) {
  const before = useRef(new Map<number, number>());
  // Room to drag well past a usual day.
  const scale = Math.max(12, blockScale(days));

  return (
    <ul class="space-y-1.5 px-3 pt-4 pb-4 sm:px-5">
      {days.map((day) => {
        const name = weekdayNames()[day.day_index];
        const isToday = day.day_index === today;
        const studies = day.net_hours > 0;
        return (
          <li key={day.day_index} data-day={day.day_index} class="flex items-center gap-2 sm:gap-3">
            <button
              type="button"
              class={`h-8 w-14 shrink-0 rounded-full border text-xs pointer-coarse:h-11 ${studies ? 'border-line-strong text-fg' : 'border-dashed border-line text-fg-3'} ${isToday ? 'bg-fg! font-medium text-canvas!' : ''}`}
              aria-pressed={studies}
              aria-label={msg.studyOn(name)}
              title={isToday ? msg.today(name) : name}
              onClick={() => {
                if (studies) before.current.set(day.day_index, day.net_hours);
                onChange(day.day_index, studies ? 0 : (before.current.get(day.day_index) ?? DEFAULT_HOURS));
              }}
            >
              {weekdayShortNames()[day.day_index]}
            </button>
            <input
              type="range"
              class="day-range min-w-0 flex-1"
              min={0}
              max={scale}
              step={0.5}
              value={day.net_hours}
              aria-label={msg.slider(name)}
              aria-valuetext={hoursLabel(day.net_hours)}
              style={{ '--filled': `${Math.min(1, day.net_hours / scale) * 100}%`, '--hour': `${100 / scale}%` }}
              onInput={(e) => onChange(day.day_index, e.currentTarget.valueAsNumber)}
            />
            <CommitInput
              id={`day-${day.day_index}`}
              class={`field num w-14 shrink-0 px-0! text-center text-base font-semibold ${studies ? '' : 'text-fg-3!'}`}
              inputMode="decimal"
              aria-label={msg.netHours(name)}
              value={formatForInput(day.net_hours)}
              onCommit={(raw) => {
                const hours = commitHours(raw);
                if (hours !== undefined) onChange(day.day_index, hours);
              }}
            />
          </li>
        );
      })}
    </ul>
  );
}
