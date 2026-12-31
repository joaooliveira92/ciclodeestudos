import { ChevronLeft, ChevronRight, Minimize2 } from 'lucide-preact';
import { useState } from 'preact/hooks';
import { useThumb } from '../state/useThumb';
import type { Day } from '../db/types';
import {
  blockScale,
  dayNumber,
  EVERY_WEEKDAY,
  inSameMonth,
  monthGrid,
  periodTitle,
  shift,
  totalHours,
  weekDates,
  weekdayIndex,
  WEEKDAY_NAMES,
  type CalendarView,
} from '../domain/calendar';
import { formatDecimal } from '../domain/format';
import { AvailabilityMonth } from './AvailabilityMonth';
import { HourBlocks, hoursLabel, HourStepper } from './HourControls';
import { useToday } from '../state/useToday';
import { SlidingNumber } from './SlidingNumber';
import { messages } from '../i18n/locale';

const msg = messages(
  {
    views: { day: 'Dia', week: 'Semana', month: 'Mês' },
    today: ', hoje',
    hour: 'hora líquida',
    hours: 'horas líquidas',
    presets: 'Atalhos de horas',
    inMonth: 'no mês',
    inWeek: 'na semana',
    title: 'Disponibilidade',
    collapse: 'Recolher calendário',
    collapseTip: 'Recolher',
    view: 'Visualização',
    previous: 'Período anterior',
    todayButton: 'Hoje',
    next: 'Próximo período',
    appliesTo: (weekdays: string) => `A alteração vale para ${weekdays}.`,
    repeats: 'As horas se repetem toda semana.',
  },
  {
    views: { day: 'Day', week: 'Week', month: 'Month' },
    today: ', today',
    hour: 'net hour',
    hours: 'net hours',
    presets: 'Hour shortcuts',
    inMonth: 'this month',
    inWeek: 'this week',
    title: 'Availability',
    collapse: 'Collapse calendar',
    collapseTip: 'Collapse',
    view: 'View',
    previous: 'Previous period',
    todayButton: 'Today',
    next: 'Next period',
    appliesTo: (weekdays: string) => `The change applies to ${weekdays}.`,
    repeats: 'The hours repeat every week.',
  },
);

const VIEWS: [CalendarView, string][] = [
  ['day', msg.views.day],
  ['week', msg.views.week],
  ['month', msg.views.month],
];

const PRESETS = [0, 1, 2, 4, 6, 8];

interface ViewProps {
  days: Day[];
  date: string;
  today: string;
  onChange: (dayIndex: number, hours: number) => void;
}

/** Seven columns of blocks on wide screens; one row per day on narrow ones. */
function WeekView({ days, date, today, onChange, onOpenDay }: ViewProps & { onOpenDay: (date: string) => void }) {
  const scale = blockScale(days);
  return (
    <ol class="grid h-full min-h-0 grid-cols-1 content-start divide-y divide-line overflow-y-auto lg:grid-cols-7 lg:grid-rows-[minmax(24rem,1fr)] lg:content-stretch lg:divide-x lg:divide-y-0">
      {weekDates(date).map((d) => {
        const day = days[weekdayIndex(d)];
        const set = (hours: number) => onChange(day.day_index, hours);
        return (
          <li key={day.day_index} class="flex min-h-0 min-w-0 items-center gap-3 p-3 lg:flex-col lg:items-stretch" data-date={d} style={{ '--col': day.day_index }}>
            <button type="button" class="w-20 shrink-0 rounded-md py-1 text-left hover:bg-surface lg:w-auto" onClick={() => onOpenDay(d)}>
              <span class="block truncate text-xs text-fg-2">{WEEKDAY_NAMES[day.day_index]}</span>
              <span class={`num inline-block text-2xl font-semibold ${d === today ? '-ml-1.5 rounded-md bg-fg px-1.5 text-canvas' : ''}`}>
                {dayNumber(d)}
              </span>
              {d === today && <span class="sr-only">{msg.today}</span>}
            </button>
            <div class="hidden min-h-0 flex-1 lg:block">
              <HourBlocks hours={day.net_hours} scale={scale} name={WEEKDAY_NAMES[day.day_index]} onChange={set} />
            </div>
            <span class="h-2 min-w-0 flex-1 rounded-full bg-line lg:hidden" aria-hidden="true">
              <span class="meter block h-full rounded-full bg-fg" style={{ width: `${Math.min(1, day.net_hours / scale) * 100}%` }} />
            </span>
            <HourStepper hours={day.net_hours} name={WEEKDAY_NAMES[day.day_index]} onChange={set} />
          </li>
        );
      })}
    </ol>
  );
}

function DayView({ days, date, onChange }: ViewProps) {
  const day = days[weekdayIndex(date)];
  const set = (hours: number) => onChange(day.day_index, hours);
  const scale = blockScale(days);
  return (
    <div class="h-full min-h-0 overflow-y-auto">
      <div class="mx-auto flex min-h-full w-full max-w-2xl flex-col justify-center gap-8 p-5 sm:p-8">
        <p class="flex flex-wrap items-baseline gap-x-3">
          <span class="num text-7xl leading-none font-semibold sm:text-8xl"><SlidingNumber value={formatDecimal(day.net_hours)} /></span>
          <span class="text-fg-2">
            {day.net_hours === 1 ? msg.hour : msg.hours}, <SlidingNumber value={formatDecimal(day.net_hours * 60)} /> min
          </span>
        </p>
        <div>
          <div class="h-24 sm:h-32">
            <HourBlocks hours={day.net_hours} scale={scale} name={WEEKDAY_NAMES[day.day_index]} onChange={set} horizontal />
          </div>
          <div class="num mt-2 flex justify-between text-[11px] text-fg-3" aria-hidden="true">
            <span>0 h</span>
            <span>{hoursLabel(scale)}</span>
          </div>
        </div>
        <div class="flex flex-wrap items-center justify-between gap-4">
          <HourStepper hours={day.net_hours} name={WEEKDAY_NAMES[day.day_index]} onChange={set} />
          <div class="grid w-full grid-cols-6 gap-1 sm:flex sm:w-auto" role="group" aria-label={msg.presets}>
            {PRESETS.map((h) => (
              <button
                key={h}
                type="button"
                class={`btn num px-0! sm:px-3! ${day.net_hours === h ? 'border-fg! bg-fg! text-canvas!' : ''}`}
                aria-pressed={day.net_hours === h}
                onClick={() => set(h)}
              >
                {h} h
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

interface Props {
  titleId: string;
  days: Day[];
  onChange: (dayIndex: number, hours: number) => void;
  onClose: () => void;
}

export function AvailabilityCalendar({ titleId, days, onChange, onClose }: Props) {
  const today = useToday();
  const [view, setView] = useState<CalendarView>('week');
  const views = useThumb<HTMLDivElement>();
  const [date, setDate] = useState(today);

  const openDay = (next: string) => {
    setDate(next);
    setView('day');
  };

  const period = view !== 'month' ? weekDates(date) : monthGrid(date).filter((d) => inSameMonth(d, date));
  const unit = view === 'month' ? msg.inMonth : msg.inWeek;
  const shared = { days, date, today, onChange };

  return (
    <>
      <header class="space-y-3 border-b border-line px-4 py-4 sm:px-6">
        <div class="flex items-center justify-between gap-3">
          <h2 id={titleId} class="text-sm font-medium text-fg-2">
            {msg.title}
          </h2>
          <button type="button" class="btn w-8 px-0!" onClick={onClose} aria-label={msg.collapse} title={msg.collapseTip}>
            <Minimize2 size={14} aria-hidden="true" />
          </button>
        </div>
        <div class="flex flex-wrap items-center justify-between gap-3">
          <p class="text-xl font-semibold tracking-tight sm:text-3xl" aria-live="polite">
            <span key={periodTitle(view, date)} class="value-swap">{periodTitle(view, date)}</span>
          </p>
          <div class="flex flex-wrap items-center gap-3">
            <div ref={views.ref} class="thumbed thumb-solid flex rounded-md border border-line p-0.5" role="group" aria-label={msg.view}>
              {VIEWS.map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  class={`h-7 rounded px-2.5 text-[13px] pointer-coarse:h-10 sm:px-3 ${view === value ? 'font-medium text-canvas' : 'text-fg-2 hover:text-fg'}`}
                  aria-pressed={view === value}
                  data-thumb={view === value || undefined}
                  onClick={() => setView(value)}
                >
                  {label}
                </button>
              ))}
            </div>
            <div class="flex items-center gap-1">
              <button type="button" class="btn w-8 px-0!" onClick={() => setDate(shift(view, date, -1))} aria-label={msg.previous}>
                <ChevronLeft size={16} aria-hidden="true" />
              </button>
              <button type="button" class="btn" onClick={() => setDate(today)}>
                {msg.todayButton}
              </button>
              <button type="button" class="btn w-8 px-0!" onClick={() => setDate(shift(view, date, 1))} aria-label={msg.next}>
                <ChevronRight size={16} aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </header>

      <div key={view} class="view-enter min-h-0 flex-1">
        {view === 'week' && <WeekView {...shared} onOpenDay={openDay} />}
        {view === 'day' && <DayView {...shared} />}
        {view === 'month' && <AvailabilityMonth days={days} date={date} onOpenDay={openDay} />}
      </div>

      <footer class="flex flex-wrap items-baseline justify-between gap-2 border-t border-line px-4 py-3 sm:px-6">
        <p class="text-xs text-fg-2">
          {view === 'day'
            ? msg.appliesTo(EVERY_WEEKDAY[weekdayIndex(date)])
            : msg.repeats}
        </p>
        <p>
          <span class="num text-xl font-semibold"><SlidingNumber value={hoursLabel(totalHours(days, period))} /></span>{' '}
          <span class="text-xs text-fg-2">{unit}</span>
        </p>
      </footer>
    </>
  );
}
