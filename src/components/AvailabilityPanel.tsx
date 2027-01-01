import { CalendarRange, Coffee, CopyCheck, Eraser, Maximize2, MoreHorizontal } from 'lucide-preact';
import { useRef, useState } from 'preact/hooks';
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuGroup,
  ContextMenuItem,
  ContextMenuLabel,
  ContextMenuSeparator,
  ContextMenuSub,
  ContextMenuSubContent,
  ContextMenuSubTrigger,
  ContextMenuTrigger,
} from '@/components/ui/context-menu';
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import type { Day } from '../db/types';
import { blockScale, WEEKDAY_NAMES, WEEKDAY_SHORT_NAMES, weekdayIndex } from '../domain/calendar';
import { weeklyHours } from '../domain/calc';
import { formatForInput } from '../domain/format';
import { commitHours } from '../domain/parse';
import { useKeyCommands } from '../keys/row';
import { lazy, loadFailed } from '../lazy';
import { toast } from '../state/toast';
import { CommitInput } from './CommitInput';
import { ExpandingDialog } from './ExpandingDialog';
import { HourBlocks, hoursLabel } from './HourControls';
import { MenuKeys } from './Keys';
import { PanelHeader } from './PanelHeader';
import { useToday } from '../state/useToday';
import { SlidingNumber } from './SlidingNumber';
import { messages } from '../i18n/locale';

const msg = messages(
  {
    step: 'Etapa 1',
    title: 'Disponibilidade semanal',
    net: 'líquidas',
    first: 'Comece pelas horas que você tem para estudar em cada dia. Depois cadastre as disciplinas: o tempo é dividido entre elas.',
    calendar: 'Calendário',
    today: (day: string) => `${day}, hoje`,
    netHours: (day: string) => `Horas líq. de ${day}`,
    actions: 'Ações',
    actionsLabel: 'Ações da disponibilidade',
    toWeekdays: 'Copiar para dias úteis',
    toAllDays: 'Copiar para todos os dias',
    rest: 'Dia de descanso',
    openCalendar: 'Abrir calendário',
    clearWeek: 'Zerar semana',
    onWeekdays: (hours: string) => `${hours} de segunda a sexta`,
    onAllDays: (hours: string) => `${hours} em todos os dias`,
    dayOff: (day: string) => `${day} sem estudo`,
    weekCleared: 'Semana zerada',
    undo: 'Desfazer',
  },
  {
    step: 'Step 1',
    title: 'Weekly availability',
    net: 'net',
    first: 'Start with the hours you can study on each day. Then add your subjects: the time is shared among them.',
    calendar: 'Calendar',
    today: (day: string) => `${day}, today`,
    netHours: (day: string) => `Net hours on ${day}`,
    actions: 'Actions',
    actionsLabel: 'Availability actions',
    toWeekdays: 'Copy to weekdays',
    toAllDays: 'Copy to every day',
    rest: 'Rest day',
    openCalendar: 'Open calendar',
    clearWeek: 'Clear the week',
    onWeekdays: (hours: string) => `${hours} from Monday to Friday`,
    onAllDays: (hours: string) => `${hours} on every day`,
    dayOff: (day: string) => `No study on ${day}`,
    weekCleared: 'Week cleared',
    undo: 'Undo',
  },
);

const AvailabilityCalendar = lazy(() => import('./AvailabilityCalendar').then((m) => m.AvailabilityCalendar));

const ITEM = 'cursor-pointer gap-2 px-2.5 py-1.5 text-[13px] pointer-coarse:min-h-11';
const FLOATING = 'floating border border-line-strong bg-panel shadow-lg';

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

  /** The day the menu was opened on; null when opened anywhere else in the panel. */
  const [pointed, setPointed] = useState<number | null>(null);
  const day = days.find((d) => d.day_index === pointed);

  // Read on the press as well, as a long press on touch opens the menu without a `contextmenu` event.
  const point = (e: Event) => {
    const column = (e.target as Element).closest<HTMLElement>('[data-day]');
    setPointed(column ? Number(column.dataset.day) : null);
  };

  /** Writes several days at once, offering to put them back. */
  const setDays = (targets: Day[], hours: number, title: string) => {
    const changed = targets.filter((d) => d.net_hours !== hours);
    changed.forEach((d) => onChange(d.day_index, hours));
    toast({ title, action: { label: msg.undo, run: () => changed.forEach((d) => onChange(d.day_index, d.net_hours)) } });
  };
  const weekdays = days.filter((d) => d.day_index < 5);
  const same = (targets: Day[], hours: number) => targets.every((d) => d.net_hours === hours);
  const clearWeek = () => setDays(days, 0, msg.weekCleared);

  useKeyCommands((command) => {
    if (command === 'week-clear' && !same(days, 0)) clearWeek();
  });

  /** What can be done with one day, under its name or in its submenu. */
  const dayItems = (from: Day) => (
    <>
      <ContextMenuItem
        className={ITEM}
        data-menu-cmd="menu-weekdays"
        disabled={same(weekdays, from.net_hours)}
        onClick={() => setDays(weekdays, from.net_hours, msg.onWeekdays(hoursLabel(from.net_hours)))}
      >
        <CalendarRange aria-hidden="true" />
        {msg.toWeekdays}
        <MenuKeys id="menu-weekdays" />
      </ContextMenuItem>
      <ContextMenuItem
        className={ITEM}
        data-menu-cmd="menu-all-days"
        disabled={same(days, from.net_hours)}
        onClick={() => setDays(days, from.net_hours, msg.onAllDays(hoursLabel(from.net_hours)))}
      >
        <CopyCheck aria-hidden="true" />
        {msg.toAllDays}
        <MenuKeys id="menu-all-days" />
      </ContextMenuItem>
      <ContextMenuItem className={ITEM} data-menu-cmd="menu-rest" disabled={from.net_hours === 0} onClick={() => setDays([from], 0, msg.dayOff(WEEKDAY_NAMES[from.day_index]))}>
        <Coffee aria-hidden="true" />
        {msg.rest}
        <MenuKeys id="menu-rest" />
      </ContextMenuItem>
    </>
  );

  /** One list for the button and the right click. Away from a day, each day has a submenu. */
  const menuItems = (from?: Day) => (
    <>
      {from && (
        <>
          <ContextMenuGroup>
            <ContextMenuLabel className="flex items-center gap-2 px-2.5 py-1.5">
              <span class="min-w-0 flex-1 truncate text-fg">{WEEKDAY_NAMES[from.day_index]}</span>
              <span class="num font-normal">{hoursLabel(from.net_hours)}</span>
            </ContextMenuLabel>
          </ContextMenuGroup>
          <ContextMenuSeparator />
          {dayItems(from)}
          <ContextMenuSeparator />
        </>
      )}
      <ContextMenuItem className={ITEM} data-menu-cmd="availability" onClick={open}>
        <Maximize2 aria-hidden="true" />
        {msg.openCalendar}
        <MenuKeys id="availability" />
      </ContextMenuItem>
      <ContextMenuItem className={ITEM} data-menu-cmd="week-clear" disabled={same(days, 0)} onClick={clearWeek}>
        <Eraser aria-hidden="true" />
        {msg.clearWeek}
        <MenuKeys id="week-clear" />
      </ContextMenuItem>
      {!from && (
        <>
          <ContextMenuSeparator />
          {days.map((d) => (
            <ContextMenuSub key={d.day_index}>
              <ContextMenuSubTrigger className={ITEM} data-menu-cmd={`menu-day-${d.day_index}`}>
                <span class="w-20">{WEEKDAY_NAMES[d.day_index]}</span>
                <span class="num text-fg-3">{hoursLabel(d.net_hours)}</span>
                <MenuKeys id={`menu-day-${d.day_index}`} />
              </ContextMenuSubTrigger>
              <ContextMenuSubContent className={`${FLOATING} w-64`}>{dayItems(d)}</ContextMenuSubContent>
            </ContextMenuSub>
          ))}
        </>
      )}
    </>
  );

  return (
    <section ref={panel} class="panel" aria-labelledby="availability-title">
      <ContextMenu>
        <ContextMenuTrigger render={<div />} className="select-text pointer-coarse:select-none" onPointerDownCapture={point} onContextMenuCapture={point}>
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
            <DropdownMenu>
              <Tooltip>
                <DropdownMenuTrigger
                  render={<TooltipTrigger delay={300} />}
                  className="btn -ml-2 w-8 border-transparent! px-0! data-[popup-open]:border-line-strong!"
                  aria-label={msg.actionsLabel}
                >
                  <MoreHorizontal size={14} aria-hidden="true" />
                </DropdownMenuTrigger>
                <TooltipContent>{msg.actions}</TooltipContent>
              </Tooltip>
              <DropdownMenuContent align="end" className={`${FLOATING} w-64`}>
                {menuItems()}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </PanelHeader>
        {weeklyHours(days) === 0 && <p class="px-5 pt-4 text-fg-2">{msg.first}</p>}
        <ul class="grid grid-cols-7 gap-1 px-3 py-4 sm:gap-2 sm:px-5">
          {days.map((day) => (
            <li key={day.day_index} data-day={day.day_index} class="flex min-w-0 flex-col items-center gap-2" style={{ '--col': day.day_index }}>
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
        </ContextMenuTrigger>
        <ContextMenuContent className={`${FLOATING} w-64`}>{menuItems(day)}</ContextMenuContent>
      </ContextMenu>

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
