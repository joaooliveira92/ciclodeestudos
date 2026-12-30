import { ChevronLeft, ChevronRight, Minimize2 } from 'lucide-preact';
import { useState } from 'preact/hooks';
import type { Day } from '../db/types';
import {
  blockScale,
  dayNumber,
  EVERY_WEEKDAY,
  hoursOn,
  inSameMonth,
  monthGrid,
  periodTitle,
  shift,
  shortDate,
  totalHours,
  weekDates,
  weekdayIndex,
  type CalendarView,
} from '../domain/calendar';
import { todayInSaoPaulo } from '../domain/date';
import { formatDecimal } from '../domain/format';
import { HourBlocks, hoursLabel, HourStepper } from './HourControls';

const VIEWS: [CalendarView, string][] = [
  ['day', 'Dia'],
  ['week', 'Semana'],
  ['month', 'Mês'],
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
          <li key={day.day_index} class={`flex min-h-0 min-w-0 items-center gap-3 p-3 lg:flex-col lg:items-stretch ${d === today ? 'bg-surface' : ''}`} data-date={d}>
            <button type="button" class="w-20 shrink-0 rounded-md py-1 text-left hover:bg-surface lg:w-auto" onClick={() => onOpenDay(d)}>
              <span class="block truncate text-xs text-fg-2">{day.day_label}</span>
              <span class="flex items-baseline justify-between gap-1">
                <span class="num text-2xl font-semibold">{dayNumber(d)}</span>
                {d === today && <span class="text-[11px] text-fg-2">hoje</span>}
              </span>
            </button>
            <div class="hidden min-h-0 flex-1 lg:block">
              <HourBlocks hours={day.net_hours} scale={scale} name={day.day_label} onChange={set} />
            </div>
            <span class="h-2 min-w-0 flex-1 rounded-full bg-line lg:hidden" aria-hidden="true">
              <span class="block h-full rounded-full bg-fg" style={{ width: `${Math.min(1, day.net_hours / scale) * 100}%` }} />
            </span>
            <HourStepper hours={day.net_hours} name={day.day_label} onChange={set} />
          </li>
        );
      })}
    </ol>
  );
}

function DayView({ days, date, onChange }: ViewProps) {
  const day = days[weekdayIndex(date)];
  const set = (hours: number) => onChange(day.day_index, hours);
  return (
    <div class="grid h-full min-h-0 gap-8 overflow-y-auto p-5 sm:grid-cols-[1fr_minmax(8rem,14rem)] sm:p-8">
      <div class="flex flex-col items-start justify-center gap-6">
        <p>
          <span class="num block text-7xl leading-none font-semibold sm:text-8xl">{formatDecimal(day.net_hours)}</span>
          <span class="mt-2 block text-fg-2">
            {day.net_hours === 1 ? 'hora líquida' : 'horas líquidas'}, {formatDecimal(day.net_hours * 60)} min
          </span>
        </p>
        <HourStepper hours={day.net_hours} name={day.day_label} onChange={set} />
        <div class="flex flex-wrap gap-1" role="group" aria-label="Atalhos de horas">
          {PRESETS.map((h) => (
            <button
              key={h}
              type="button"
              class={`btn num ${day.net_hours === h ? 'border-fg! text-fg!' : ''}`}
              aria-pressed={day.net_hours === h}
              onClick={() => set(h)}
            >
              {h} h
            </button>
          ))}
        </div>
      </div>
      <div class="min-h-72">
        <HourBlocks hours={day.net_hours} scale={blockScale(days)} name={day.day_label} onChange={set} />
      </div>
    </div>
  );
}

function MonthView({ days, date, today, onOpenDay }: ViewProps & { onOpenDay: (date: string) => void }) {
  const scale = blockScale(days);
  return (
    <div class="flex h-full min-h-0 flex-col overflow-y-auto">
      <div class="grid grid-cols-7 border-b border-line text-center text-[11px] text-fg-3" aria-hidden="true">
        {days.map((d) => (
          <span key={d.day_index} class="py-2">
            {d.day_label.slice(0, 3)}
          </span>
        ))}
      </div>
      <div class="grid flex-1 auto-rows-fr grid-cols-7 gap-px bg-line">
        {monthGrid(date).map((d) => {
          const hours = hoursOn(days, d);
          const outside = !inSameMonth(d, date);
          return (
            <button
              key={d}
              type="button"
              class={`flex min-h-16 flex-col justify-between gap-1 bg-panel p-1.5 text-left hover:bg-surface sm:p-2 ${outside ? 'opacity-35' : ''}`}
              aria-label={`${shortDate(d)}: ${hoursLabel(hours)}`}
              onClick={() => onOpenDay(d)}
            >
              <span class={`num text-xs ${d === today ? 'self-start rounded-full bg-fg px-1.5 text-canvas' : 'text-fg-2'}`}>
                {dayNumber(d)}
              </span>
              <span class="num text-sm font-medium sm:text-lg">{hoursLabel(hours)}</span>
              <span class="h-1.5 w-full rounded-full bg-line">
                <span class="block h-full rounded-full bg-fg" style={{ width: `${Math.min(1, hours / scale) * 100}%` }} />
              </span>
            </button>
          );
        })}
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
  const today = todayInSaoPaulo();
  const [view, setView] = useState<CalendarView>('week');
  const [date, setDate] = useState(today);

  const openDay = (next: string) => {
    setDate(next);
    setView('day');
  };

  const period = view === 'day' ? [date] : view === 'week' ? weekDates(date) : monthGrid(date).filter((d) => inSameMonth(d, date));
  const unit = view === 'day' ? 'no dia' : view === 'week' ? 'na semana' : 'no mês';
  const shared = { days, date, today, onChange };

  return (
    <>
      <header class="space-y-3 border-b border-line px-4 py-4 sm:px-6">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <h2 id={titleId} class="text-lg font-semibold">
            Disponibilidade
          </h2>
          <div class="flex items-center gap-2">
            <div class="flex rounded-md border border-line p-0.5" role="group" aria-label="Visualização">
              {VIEWS.map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  class={`h-7 rounded px-2.5 text-[13px] sm:px-3 ${view === value ? 'bg-fg font-medium text-canvas' : 'text-fg-2 hover:text-fg'}`}
                  aria-pressed={view === value}
                  onClick={() => setView(value)}
                >
                  {label}
                </button>
              ))}
            </div>
            <button type="button" class="btn w-8 px-0!" onClick={onClose} aria-label="Recolher calendário" title="Recolher">
              <Minimize2 size={14} aria-hidden="true" />
            </button>
          </div>
        </div>
        <div class="flex flex-wrap items-end justify-between gap-3">
          <p class="text-xl font-semibold tracking-tight sm:text-3xl" aria-live="polite">
            {periodTitle(view, date)}
          </p>
          <div class="flex items-center gap-1">
            <button type="button" class="btn w-8 px-0!" onClick={() => setDate(shift(view, date, -1))} aria-label="Período anterior">
              <ChevronLeft size={16} aria-hidden="true" />
            </button>
            <button type="button" class="btn" onClick={() => setDate(today)}>
              Hoje
            </button>
            <button type="button" class="btn w-8 px-0!" onClick={() => setDate(shift(view, date, 1))} aria-label="Próximo período">
              <ChevronRight size={16} aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      <div key={view} class="view-enter min-h-0 flex-1">
        {view === 'week' && <WeekView {...shared} onOpenDay={openDay} />}
        {view === 'day' && <DayView {...shared} />}
        {view === 'month' && <MonthView {...shared} onOpenDay={openDay} />}
      </div>

      <footer class="flex flex-wrap items-baseline justify-between gap-2 border-t border-line px-4 py-3 sm:px-6">
        <p class="text-xs text-fg-2">
          {view === 'day'
            ? `A alteração vale para ${EVERY_WEEKDAY[weekdayIndex(date)]}.`
            : 'As horas se repetem toda semana.'}
        </p>
        <p>
          <span class="num text-xl font-semibold">{hoursLabel(totalHours(days, period))}</span>{' '}
          <span class="text-xs text-fg-2">{unit}</span>
        </p>
      </footer>
    </>
  );
}
