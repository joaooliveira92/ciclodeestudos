import { TZDate } from '@date-fns/tz';
import { format } from 'date-fns';
import { enUS, ptBR } from 'date-fns/locale';
import { locale } from '../i18n/locale';
import { useMemo } from 'preact/hooks';
import { EventCalendar } from '@/components/reui/event-calendar/event-calendar';
import { EventCalendarMonthView } from '@/components/reui/event-calendar/event-calendar-month-view';
import type { CalendarEvent } from '@/components/reui/event-calendar/event-calendar-types';
import type { Day } from '../db/types';
import { addDays, hoursOn, monthGrid } from '../domain/calendar';
import { hoursLabel } from './HourControls';
import { messages } from '../i18n/locale';
import en from '../locales/en-US/components/AvailabilityMonth';
import pt from '../locales/pt-BR/components/AvailabilityMonth';

const msg = messages(en, pt);

const TIME_ZONE = 'America/Sao_Paulo';

const midnight = (iso: string) => {
  const [year, month, day] = iso.split('-').map(Number);
  return new TZDate(year, month - 1, day, TIME_ZONE);
};

/** ReUI's month grid, read only: each date carries one all-day event with its weekday's hours. */
export function AvailabilityMonth({ days, date, onOpenDay }: { days: Day[]; date: string; onOpenDay: (date: string) => void }) {
  const events = useMemo<CalendarEvent[]>(
    () =>
      // Six whole weeks: the grid keeps that many rows, past the month's own.
      Array.from({ length: 42 }, (_, i) => addDays(monthGrid(date)[0], i)).map((iso) => {
        const hours = hoursOn(days, iso);
        return {
          id: iso,
          title: hours ? hoursLabel(hours) : msg.off,
          start: midnight(iso),
          end: midnight(addDays(iso, 1)),
          allDay: true,
          color: hours ? 'var(--fg)' : 'var(--fg-3)',
        };
      }),
    [days, date, locale],
  );

  return (
    <EventCalendar
      events={events}
      view="month"
      date={midnight(date)}
      timeZone={TIME_ZONE}
      locale={locale === 'en-US' ? enUS : ptBR}
      weekStartsOn={1}
      interactions={{ drag: false, resize: false, selectSlot: false }}
      // The chip is read out as "4 h, 05/01".
      i18n={{ labels: msg.labels, functions: { formatEventTime: (start) => format(start, msg.chip) } }}
      onEventClick={(occurrence, e) => {
        e.preventDefault();
        onOpenDay(occurrence.eventId);
      }}
      onSlotClick={(slot) => onOpenDay(format(slot.date, 'yyyy-MM-dd'))}
      // In place of the dot and title, which cut "2,5 h" short on a phone.
      renderEvent={({ occurrence }) => <span class="num w-full truncate text-center sm:text-left">{occurrence.event.title}</span>}
      classNames={{ event: 'px-0 sm:px-1.5', monthView: 'border-t-0', monthDayHeader: 'capitalize', monthCell: 'month-cell cursor-pointer hover:bg-surface' }}
      // A new month replays the reveal of its days.
      key={date.slice(0, 7)}
      className="h-full [&_*]:border-line"
    >
      <EventCalendarMonthView />
    </EventCalendar>
  );
}
