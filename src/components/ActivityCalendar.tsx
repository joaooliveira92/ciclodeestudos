import { ChevronLeft, ChevronRight, Plus } from 'lucide-preact';
import { useState } from 'preact/hooks';
import type { Activity } from '../db/types';
import { byDay, countLabel, formatMinutes, formatSeconds, pauseSummary, type ActivityDay } from '../domain/activity';
import { addMonths, monthGrid, weekdayShortNames } from '../domain/calendar';
import { formatDate, formatDateHeading, formatWeekday } from '../domain/date';
import { formatAccuracy } from '../domain/questions';
import { lazy, loadFailed } from '../lazy';
import { useToday } from '../state/useToday';
import { ActivityRow } from './ActivityRow';
import { PanelHeader } from './PanelHeader';
import { common } from '../i18n/common';
import { localized, messages } from '../i18n/locale';
import en from '../locales/en-US/components/ActivityCalendar';
import pt from '../locales/pt-BR/components/ActivityCalendar';
import { unit } from '../domain/format';

const msg = messages(en, pt);

const Modal = lazy(() => import('./Modal').then((m) => m.Modal));

const RECENT = 8;
const monthName = localized((locale) => new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric', timeZone: 'UTC' }));

/** Short enough for a day cell on a phone. */
const short = (minutes: number) => (minutes < 60 ? unit.compactMinutes(minutes) : unit.compact(Math.floor(minutes / 60), String(minutes % 60).padStart(2, '0')));

/** A day's totals, each under its name. */
function DayMetrics({ activities, minutes }: ActivityDay) {
  const pauses = pauseSummary(activities);
  const metrics = [
    [msg.focusTime, formatMinutes(minutes)],
    [msg.efficiency, formatAccuracy(pauses.efficiency)],
    [msg.pauses, pauses.count === null ? '—' : pauses.count === 0 ? '0' : `${pauses.count} · ${formatSeconds(pauses.seconds!)}`],
    [msg.activities, String(activities.length)],
  ];
  return (
    <dl class="mt-4 grid grid-cols-2 gap-px overflow-hidden rounded-md border border-line bg-line sm:grid-cols-4">
      {metrics.map(([label, value]) => (
        <div key={label} class="bg-panel px-2.5 py-2">
          <dt class="text-[11px] text-fg-3">{label}</dt>
          <dd class="num mt-0.5 font-medium whitespace-nowrap">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function ActivityCalendar({ activities }: { activities: Activity[] }) {
  const today = useToday();
  // Null follows today, also past midnight.
  const [chosen, setMonth] = useState<string | null>(null);
  const month = chosen ?? `${today.slice(0, 7)}-01`;
  const [open, setOpen] = useState<string | null>(null);
  const days = new Map(byDay(activities).map((d) => [d.date, d]));
  const recent = activities.slice(-RECENT).reverse();
  const opened = open === null ? undefined : (days.get(open)?.activities ?? []);
  const title = monthName().format(new Date(`${month}T00:00:00Z`));
  const inMonth = [...days.values()].filter((d) => d.date.slice(0, 7) === month.slice(0, 7));
  const monthTotal = inMonth.reduce((n, d) => n + d.minutes, 0);

  return (
    <>
      <div class="flex justify-end">
        <a class="btn-primary gap-1.5" href="#new-activity" data-cmd="new-activity">
          <Plus size={14} aria-hidden="true" />
          {common.registerActivity}
        </a>
      </div>
      <div class="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] lg:items-start">
        <section class="panel overflow-hidden" aria-labelledby="calendar-title">
          <PanelHeader id="calendar-title" eyebrow={msg.activities} title={msg.title}>
            <div class="flex items-center gap-2">
              <button type="button" class="btn w-8 px-0!" aria-label={msg.previous} data-cmd="prev-month" onClick={() => setMonth(addMonths(month, -1))}>
                <ChevronLeft size={14} aria-hidden="true" />
              </button>
              <p class="min-w-36 text-center font-medium first-letter:uppercase" aria-live="polite">
                {title}
              </p>
              <button type="button" class="btn w-8 px-0!" aria-label={msg.next} data-cmd="next-month" onClick={() => setMonth(addMonths(month, 1))}>
                <ChevronRight size={14} aria-hidden="true" />
              </button>
            </div>
          </PanelHeader>
          <div class="grid grid-cols-7 border-b border-line text-center text-xs text-fg-3" aria-hidden="true">
            {weekdayShortNames().map((d) => (
              <span key={d} class="py-2">
                {d}
              </span>
            ))}
          </div>
          <div class="grid grid-cols-7 gap-px bg-line">
            {monthGrid(month).map((date) => {
              const day = days.get(date);
              const outside = date.slice(0, 7) !== month.slice(0, 7);
              return (
                <button
                  key={date}
                  type="button"
                  class={`flex min-h-16 min-w-0 flex-col items-start gap-0.5 p-1 text-left hover:bg-surface hover:inset-ring-1 hover:inset-ring-fg-2 sm:min-h-20 sm:p-2 ${day ? 'bg-surface' : outside ? 'bg-canvas' : 'bg-panel'} ${outside ? 'text-fg-3' : ''}`}
                  data-date={date}
                  aria-label={`${formatDate(date)}: ${day ? `${countLabel(day.activities.length)}, ${formatMinutes(day.minutes)}` : msg.none}`}
                  aria-current={date === today ? 'date' : undefined}
                  onClick={() => Modal.need().then(() => setOpen(date), loadFailed)}
                >
                  <span class={`num text-xs ${date === today ? 'rounded bg-fg px-1 text-canvas' : outside ? '' : 'text-fg'}`}>{Number(date.slice(8))}</span>
                  {day && (
                    <>
                      <span class="num text-xs font-semibold sm:text-sm">{short(day.minutes)}</span>
                      <span class={`text-[10px] sm:text-xs ${outside ? '' : 'text-fg-2'}`}>
                        <span class="sm:hidden">{day.activities.length}×</span>
                        <span class="max-sm:hidden">{countLabel(day.activities.length)}</span>
                      </span>
                    </>
                  )}
                </button>
              );
            })}
          </div>
          <p class="border-t border-line px-5 py-3 text-xs text-fg-2">
            {inMonth.length === 0 ? msg.noneThisMonth : msg.thisMonth(formatMinutes(monthTotal))}
          </p>
        </section>

        <section class="panel" aria-labelledby="recent-title">
          <PanelHeader id="recent-title" eyebrow={msg.activities} title={msg.recent}>
            <a class="btn" href="#history" data-cmd="go-history">
              {msg.history}
            </a>
          </PanelHeader>
          {recent.length === 0 ? (
            <p class="px-5 py-8 text-center text-fg-3">{msg.noneAtAll}</p>
          ) : (
            <ul aria-label={msg.recentList}>
              {recent.map((a) => (
                <ActivityRow key={a.id} activity={a} date />
              ))}
            </ul>
          )}
        </section>
      </div>
      {open !== null && (
        <Modal
          open
          onClose={() => setOpen(null)}
          title={formatDateHeading(open)}
          eyebrow={formatWeekday(open)}
          description={opened!.length ? undefined : msg.noneThisDay}
        >
          {opened!.length > 0 && <DayMetrics {...days.get(open)!} />}
          <ul class="-mx-5 mt-4 border-t border-line">
            {opened!.map((a) => (
              <ActivityRow key={a.id} activity={a} />
            ))}
          </ul>
        </Modal>
      )}
    </>
  );
}
