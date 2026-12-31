import { Maximize2 } from 'lucide-preact';
import { useRef, useState } from 'preact/hooks';
import type { Day } from '../db/types';
import { blockScale, WEEKDAY_NAMES, WEEKDAY_SHORT_NAMES, weekdayIndex } from '../domain/calendar';
import { weeklyHours } from '../domain/calc';
import { formatForInput } from '../domain/format';
import { commitHours } from '../domain/parse';
import { lazy, loadFailed } from '../lazy';
import { CommitInput } from './CommitInput';
import { ExpandingDialog } from './ExpandingDialog';
import { HourBlocks, hoursLabel } from './HourControls';
import { PanelHeader } from './PanelHeader';
import { useToday } from '../state/useToday';
import { SlidingNumber } from './SlidingNumber';
import { messages } from '../i18n/locale';

const msg = messages(
  {
    step: 'Etapa 1',
    title: 'Disponibilidade semanal',
    net: 'líquidas',
    calendar: 'Calendário',
    today: (day: string) => `${day}, hoje`,
    netHours: (day: string) => `Horas líq. de ${day}`,
  },
  {
    step: 'Step 1',
    title: 'Weekly availability',
    net: 'net',
    calendar: 'Calendar',
    today: (day: string) => `${day}, today`,
    netHours: (day: string) => `Net hours on ${day}`,
  },
);

const AvailabilityCalendar = lazy(() => import('./AvailabilityCalendar').then((m) => m.AvailabilityCalendar));

export function AvailabilityPanel({ days, onChange }: { days: Day[]; onChange: (dayIndex: number, hours: number) => void }) {
  const [mode, setMode] = useState<'compact' | 'open' | 'closing'>('compact');
  const panel = useRef<HTMLElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const scale = blockScale(days);
  const today = weekdayIndex(useToday());

  // Loaded before the dialog mounts, which measures its content to animate.
  const open = () => AvailabilityCalendar.need().then(() => setMode('open'), loadFailed);

  const close = () => {
    // Commits a field being typed in before the dialog goes away.
    (document.activeElement as HTMLElement | null)?.blur();
    setMode('closing');
  };

  return (
    <section ref={panel} class="panel" aria-labelledby="availability-title">
      <PanelHeader id="availability-title" eyebrow={msg.step} title={msg.title}>
        <div class="flex items-center gap-4">
          <p>
            <span class="num text-2xl font-semibold"><SlidingNumber value={hoursLabel(weeklyHours(days))} /></span>{' '}
            <span class="text-xs text-fg-3">{msg.net}</span>
          </p>
          <button ref={trigger} type="button" class="btn" data-cmd="availability" onClick={open} onPointerEnter={AvailabilityCalendar.warm} onFocus={AvailabilityCalendar.warm} aria-haspopup="dialog">
            <Maximize2 size={14} aria-hidden="true" />
            {msg.calendar}
          </button>
        </div>
      </PanelHeader>
      <ul class="grid grid-cols-7 gap-1 px-3 py-4 sm:gap-2 sm:px-5">
        {days.map((day) => (
          <li key={day.day_index} class="flex min-w-0 flex-col items-center gap-2" style={{ '--col': day.day_index }}>
            <div class="h-40 w-full">
              <HourBlocks hours={day.net_hours} scale={scale} name={WEEKDAY_NAMES[day.day_index]} onChange={(h) => onChange(day.day_index, h)} />
            </div>
            <label
              for={`day-${day.day_index}`}
              class={`rounded-full px-1.5 text-xs ${day.day_index === today ? 'bg-fg font-medium text-canvas' : 'text-fg-2'}`}
              title={day.day_index === today ? msg.today(WEEKDAY_NAMES[day.day_index]) : WEEKDAY_NAMES[day.day_index]}
            >
              {WEEKDAY_SHORT_NAMES[day.day_index]}
            </label>
            <CommitInput
              id={`day-${day.day_index}`}
              class={`field num w-full min-w-0 px-0! text-center ${day.net_hours === 0 ? 'text-fg-3!' : ''}`}
              inputMode="decimal"
              aria-label={msg.netHours(WEEKDAY_NAMES[day.day_index])}
              value={formatForInput(day.net_hours)}
              onCommit={(raw) => {
                const hours = commitHours(raw);
                if (hours !== undefined) onChange(day.day_index, hours);
              }}
            />
          </li>
        ))}
      </ul>

      {mode !== 'compact' && (
        <ExpandingDialog
          origin={panel}
          labelledBy="calendar-title"
          closing={mode === 'closing'}
          onRequestClose={close}
          onClosed={() => {
            setMode('compact');
            trigger.current?.focus({ preventScroll: true });
          }}
        >
          <AvailabilityCalendar titleId="calendar-title" days={days} onChange={onChange} onClose={close} />
        </ExpandingDialog>
      )}
    </section>
  );
}
