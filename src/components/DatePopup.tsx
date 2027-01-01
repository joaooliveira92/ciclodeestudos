import { Popover } from '@base-ui/react/popover';
import { ChevronDown, ChevronLeft, ChevronRight } from 'lucide-preact';
import type { ComponentProps, RefObject } from 'preact';
import { DayPicker, getDefaultClassNames } from 'react-day-picker';
import { enUS, ptBR } from 'react-day-picker/locale';
import { locale } from '../i18n/locale';
import { dateOf, isoOf, MIN_DATE, todayInSaoPaulo } from '../domain/date';
import { SelectMenu } from './SelectMenu';
import { messages } from '../i18n/locale';
import en from '../locales/en-US/components/DatePopup';
import pt from '../locales/pt-BR/components/DatePopup';

const msg = messages(en, pt);

export interface DatePopupProps {
  anchor: RefObject<HTMLButtonElement | null>;
  open: boolean;
  label: string;
  /** ISO date, or null when none is chosen. */
  value: string | null;
  onSelect: (value: string | null) => void;
  onClose: () => void;
  clearable: boolean;
}

const base = getDefaultClassNames();
const NAV = `${base.button_previous} btn size-8 px-0! aria-disabled:opacity-35`;

const CLASSES = {
  months: `${base.months} relative`,
  month: `${base.month} flex flex-col gap-3`,
  nav: `${base.nav} absolute inset-x-0 top-0 flex items-center justify-between`,
  button_previous: NAV,
  button_next: NAV,
  month_caption: `${base.month_caption} flex h-8 items-center justify-center px-9`,
  dropdowns: `${base.dropdowns} relative z-10 mx-auto flex w-fit items-center gap-1 text-[13px] font-medium`,
  weekday: `${base.weekday} size-8 text-[11px] font-normal text-fg-3 select-none pointer-coarse:size-10`,
  day: `${base.day} group p-0 text-center`,
  day_button: `${base.day_button} num size-8 rounded-md text-xs hover:bg-surface group-data-selected:bg-fg group-data-selected:text-canvas pointer-coarse:size-10`,
  today: `${base.today} [&>button]:border [&>button]:border-line-strong`,
  outside: `${base.outside} text-fg-3`,
  hidden: `${base.hidden} invisible`,
};

const CHEVRONS = { left: ChevronLeft, right: ChevronRight, up: ChevronDown, down: ChevronDown };

// Declared out here: as new components on each render, the calendar would remount them, closing an open list.
const COMPONENTS: ComponentProps<typeof DayPicker>['components'] = {
  // Month and year, in place of the calendar's native selects.
  Dropdown: ({ options = [], value, onChange, 'aria-label': label }) => (
    <SelectMenu
      class="field h-8! gap-1! px-2! capitalize"
      aria-label={label as string}
      value={String(value as string | number)}
      options={options.map((o) => ({ value: String(o.value), label: o.label }))}
      // The calendar only reads the chosen value from the event.
      onChange={(next) => onChange?.({ target: { value: next } } as unknown as Parameters<typeof onChange>[0])}
    />
  ),
  Chevron: ({ orientation = 'down' }) => {
    const Icon = CHEVRONS[orientation];
    return <Icon size={14} aria-hidden="true" />;
  },
};

/** The calendar of `DatePicker`, as in ReUI's `c-calendar-24`: a popover holding a single-date calendar. */
export function DatePopup({ anchor, open, label, value, onSelect, onClose, clearable }: DatePopupProps) {
  const today = dateOf(todayInSaoPaulo());
  const selected = value === null ? undefined : dateOf(value);
  // Ten years ahead covers any exam; a later stored date stays reachable.
  const last = Math.max(today.getFullYear() + 10, selected?.getFullYear() ?? 0);

  return (
    <Popover.Root
      open={open}
      onOpenChange={(next, details) => {
        // A press on the button itself is left to its own click, which closes.
        const onAnchor = details.reason === 'outside-press' && anchor.current?.contains(details.event.target as Node);
        if (!next && !onAnchor) onClose();
      }}
    >
      {/* Outside a modal <dialog> the calendar would be covered and inert. */}
      <Popover.Portal container={anchor.current?.closest('dialog') ?? undefined}>
        <Popover.Positioner anchor={anchor} align="start" sideOffset={4} collisionPadding={8} className="z-50">
          <Popover.Popup
            aria-label={label}
            finalFocus={anchor}
            class="floating max-h-(--available-height) overflow-auto rounded-lg border border-line-strong bg-panel p-3 shadow-lg"
          >
            <DayPicker
              mode="single"
              required
              autoFocus
              captionLayout="dropdown"
              showOutsideDays
              locale={locale === 'en-US' ? enUS : ptBR}
              today={today}
              selected={selected}
              defaultMonth={selected ?? today}
              startMonth={dateOf(MIN_DATE)}
              endMonth={new Date(last, 11)}
              classNames={CLASSES}
              components={COMPONENTS}
              onSelect={(date: Date) => {
                onSelect(isoOf(date));
                onClose();
              }}
            />
            {clearable && value !== null && (
              <button
                type="button"
                class="btn mt-2 w-full"
                onClick={() => {
                  onSelect(null);
                  onClose();
                }}
              >
                {msg.clear}
              </button>
            )}
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
