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
import { weekdayNames, weekdayIndex } from '../domain/calendar';
import { weeklyHours } from '../domain/calc';
import { useKeyCommands } from '../keys/row';
import { lazy, loadFailed } from '../lazy';
import { toast } from '../state/toast';
import { ExpandingDialog } from './ExpandingDialog';
import { hoursLabel } from './HourControls';
import { MenuKeys } from './Keys';
import { PanelHeader } from './PanelHeader';
import { useToday } from '../state/useToday';
import { SlidingNumber } from './SlidingNumber';
import { WeekChart } from './WeekChart';
import { messages } from '../i18n/locale';
import en from '../locales/en-US/components/AvailabilityPanel';
import pt from '../locales/pt-BR/components/AvailabilityPanel';

const msg = messages(en, pt);

const AvailabilityCalendar = lazy(() => import('./AvailabilityCalendar').then((m) => m.AvailabilityCalendar));

const ITEM = 'cursor-pointer gap-2 px-2.5 py-1.5 text-[13px] pointer-coarse:min-h-11';
const FLOATING = 'floating border border-line-strong bg-panel shadow-lg';

export function AvailabilityPanel({ days, onChange }: { days: Day[]; onChange: (dayIndex: number, hours: number) => void }) {
  const [mode, setMode] = useState<'compact' | 'open' | 'closing'>('compact');
  const panel = useRef<HTMLElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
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

  const total = weeklyHours(days);
  const studied = days.filter((d) => d.net_hours > 0).length;
  const oneDecimal = (hours: number) => hoursLabel(Math.round(hours * 10) / 10);
  const stats = [
    [msg.perDay, oneDecimal(studied ? total / studied : 0)],
    [msg.onWorkdays, oneDecimal(weeklyHours(weekdays))],
    [msg.onWeekend, oneDecimal(total - weeklyHours(weekdays))],
    // An average month has 52 / 12 weeks.
    [msg.perMonth, `≈ ${hoursLabel(Math.round((total * 52) / 12))}`],
  ];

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
      <ContextMenuItem className={ITEM} data-menu-cmd="menu-rest" disabled={from.net_hours === 0} onClick={() => setDays([from], 0, msg.dayOff(weekdayNames()[from.day_index]))}>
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
              <span class="min-w-0 flex-1 truncate text-fg">{weekdayNames()[from.day_index]}</span>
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
                <span class="w-20">{weekdayNames()[d.day_index]}</span>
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
        <PanelHeader id="availability-title" title={msg.title}>
          <div class="flex items-center gap-4">
            <p>
              <span class="num text-2xl font-semibold"><SlidingNumber value={hoursLabel(total)} /></span>{' '}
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
        <WeekChart days={days} today={today} onChange={onChange} />
        <dl class="grid grid-cols-2 gap-px border-t border-line bg-line sm:grid-cols-4">
          {stats.map(([label, value]) => (
            <div key={label} class="bg-panel px-5 py-3">
              <dt class="text-xs text-fg-3">{label}</dt>
              <dd class="num mt-0.5 text-base font-semibold">
                <SlidingNumber value={value} />
              </dd>
            </div>
          ))}
        </dl>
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
