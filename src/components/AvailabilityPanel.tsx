import { CalendarRange, Coffee, CopyCheck, Eraser, Maximize2 } from 'lucide-preact';
import { useRef, useState } from 'preact/hooks';
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuGroup,
  ContextMenuItem,
  ContextMenuLabel,
  ContextMenuSeparator,
  ContextMenuShortcut,
  ContextMenuTrigger,
} from '@/components/ui/context-menu';
import type { Day } from '../db/types';
import { blockScale, weekdayIndex } from '../domain/calendar';
import { weeklyHours } from '../domain/calc';
import { formatForInput } from '../domain/format';
import { commitHours } from '../domain/parse';
import { lazy, loadFailed } from '../lazy';
import { toast } from '../state/toast';
import { CommitInput } from './CommitInput';
import { ExpandingDialog } from './ExpandingDialog';
import { HourBlocks, hoursLabel } from './HourControls';
import { PanelHeader } from './PanelHeader';
import { useToday } from '../state/useToday';
import { SlidingNumber } from './SlidingNumber';

const AvailabilityCalendar = lazy(() => import('./AvailabilityCalendar').then((m) => m.AvailabilityCalendar));

const ITEM = 'cursor-pointer gap-2 px-2.5 py-1.5 text-[13px] pointer-coarse:min-h-11';

export function AvailabilityPanel({ days, onChange }: { days: Day[]; onChange: (dayIndex: number, hours: number) => void }) {
  const [mode, setMode] = useState<'compact' | 'open' | 'closing'>('compact');
  const panel = useRef<HTMLElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const scale = blockScale(days);
  const today = weekdayIndex(useToday());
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
    toast({ title, action: { label: 'Desfazer', run: () => changed.forEach((d) => onChange(d.day_index, d.net_hours)) } });
  };
  const weekdays = days.filter((d) => d.day_index < 5);
  const same = (targets: Day[], hours: number) => targets.every((d) => d.net_hours === hours);

  // Loaded before the dialog mounts, which measures its content to animate.
  const open = () => AvailabilityCalendar.need().then(() => setMode('open'), loadFailed);

  const close = () => {
    // Commits a field being typed in before the dialog goes away.
    (document.activeElement as HTMLElement | null)?.blur();
    setMode('closing');
  };

  return (
    <section ref={panel} class="panel" aria-labelledby="availability-title">
      <ContextMenu>
        <ContextMenuTrigger render={<div />} className="select-text pointer-coarse:select-none" onPointerDownCapture={point} onContextMenuCapture={point}>
        <PanelHeader id="availability-title" eyebrow="Etapa 1" title="Disponibilidade semanal">
          <div class="flex items-center gap-4">
            <p>
              <span class="num text-2xl font-semibold"><SlidingNumber value={hoursLabel(weeklyHours(days))} /></span>{' '}
              <span class="text-xs text-fg-3">líquidas</span>
            </p>
            <button ref={trigger} type="button" class="btn" data-cmd="availability" onClick={open} onPointerEnter={AvailabilityCalendar.warm} onFocus={AvailabilityCalendar.warm} aria-haspopup="dialog">
              <Maximize2 size={14} aria-hidden="true" />
              Calendário
            </button>
          </div>
        </PanelHeader>
        <ul class="grid grid-cols-7 gap-1 px-3 py-4 sm:gap-2 sm:px-5">
          {days.map((day) => (
            <li key={day.day_index} data-day={day.day_index} class="flex min-w-0 flex-col items-center gap-2" style={{ '--col': day.day_index }}>
              <div class="h-40 w-full">
                <HourBlocks hours={day.net_hours} scale={scale} name={day.day_label} onChange={(h) => onChange(day.day_index, h)} />
              </div>
              <label
                for={`day-${day.day_index}`}
                class={`rounded-full px-1.5 text-xs ${day.day_index === today ? 'bg-fg font-medium text-canvas' : 'text-fg-2'}`}
                title={day.day_index === today ? `${day.day_label}, hoje` : day.day_label}
              >
                {day.day_label.slice(0, 3)}
              </label>
              <CommitInput
                id={`day-${day.day_index}`}
                class={`field num w-full min-w-0 px-0! text-center ${day.net_hours === 0 ? 'text-fg-3!' : ''}`}
                inputMode="decimal"
                aria-label={`Horas líq. de ${day.day_label}`}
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
        <ContextMenuContent className="floating w-64 border border-line-strong bg-panel shadow-lg">
          {day && (
            <>
              <ContextMenuGroup>
                <ContextMenuLabel className="flex items-center gap-2 px-2.5 py-1.5">
                  <span class="min-w-0 flex-1 truncate text-fg">{day.day_label}</span>
                  <span class="num font-normal">{hoursLabel(day.net_hours)}</span>
                </ContextMenuLabel>
              </ContextMenuGroup>
              <ContextMenuSeparator />
              <ContextMenuItem
                className={ITEM}
                disabled={same(weekdays, day.net_hours)}
                onClick={() => setDays(weekdays, day.net_hours, `${hoursLabel(day.net_hours)} de segunda a sexta`)}
              >
                <CalendarRange aria-hidden="true" />
                Copiar para dias úteis
              </ContextMenuItem>
              <ContextMenuItem
                className={ITEM}
                disabled={same(days, day.net_hours)}
                onClick={() => setDays(days, day.net_hours, `${hoursLabel(day.net_hours)} em todos os dias`)}
              >
                <CopyCheck aria-hidden="true" />
                Copiar para todos os dias
              </ContextMenuItem>
              <ContextMenuItem className={ITEM} disabled={day.net_hours === 0} onClick={() => setDays([day], 0, `${day.day_label} sem estudo`)}>
                <Coffee aria-hidden="true" />
                Dia de descanso
              </ContextMenuItem>
              <ContextMenuSeparator />
            </>
          )}
          <ContextMenuItem className={ITEM} onClick={open}>
            <Maximize2 aria-hidden="true" />
            Abrir calendário
            <ContextMenuShortcut>C</ContextMenuShortcut>
          </ContextMenuItem>
          <ContextMenuItem className={ITEM} disabled={same(days, 0)} onClick={() => setDays(days, 0, 'Semana zerada')}>
            <Eraser aria-hidden="true" />
            Zerar semana
          </ContextMenuItem>
        </ContextMenuContent>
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
