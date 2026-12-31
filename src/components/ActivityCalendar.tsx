import { ChevronLeft, ChevronRight, Plus } from 'lucide-preact';
import { useState } from 'preact/hooks';
import type { Activity } from '../db/types';
import { byDay, countLabel, formatMinutes } from '../domain/activity';
import { addMonths, monthGrid } from '../domain/calendar';
import { formatDate } from '../domain/date';
import { lazy, loadFailed } from '../lazy';
import { useToday } from '../state/useToday';
import { ActivityRow } from './ActivityRow';
import { PanelHeader } from './PanelHeader';

const Modal = lazy(() => import('./Modal').then((m) => m.Modal));

const WEEKDAYS = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];
const RECENT = 8;
const monthName = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric', timeZone: 'UTC' });

/** Short enough for a day cell on a phone. */
const short = (minutes: number) => (minutes < 60 ? `${minutes}m` : `${Math.floor(minutes / 60)}h${String(minutes % 60).padStart(2, '0')}`);

export function ActivityCalendar({ activities }: { activities: Activity[] }) {
  const today = useToday();
  // Null follows today, also past midnight.
  const [chosen, setMonth] = useState<string | null>(null);
  const month = chosen ?? `${today.slice(0, 7)}-01`;
  const [open, setOpen] = useState<string | null>(null);
  const days = new Map(byDay(activities).map((d) => [d.date, d]));
  const recent = activities.slice(-RECENT).reverse();
  const opened = open === null ? undefined : (days.get(open)?.activities ?? []);
  const title = monthName.format(new Date(`${month}T00:00:00Z`));
  const inMonth = [...days.values()].filter((d) => d.date.slice(0, 7) === month.slice(0, 7));
  const monthTotal = inMonth.reduce((n, d) => n + d.minutes, 0);

  return (
    <>
      <div class="flex justify-end">
        <a class="btn-primary gap-1.5" href="#nova-atividade" data-cmd="new-activity">
          <Plus size={14} aria-hidden="true" />
          Registrar atividade
        </a>
      </div>
      <div class="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] lg:items-start">
        <section class="panel overflow-hidden" aria-labelledby="calendar-title">
          <PanelHeader id="calendar-title" eyebrow="Atividades" title="Calendário">
            <div class="flex items-center gap-2">
              <button type="button" class="btn w-8 px-0!" aria-label="Mês anterior" data-cmd="prev-month" onClick={() => setMonth(addMonths(month, -1))}>
                <ChevronLeft size={14} aria-hidden="true" />
              </button>
              <p class="min-w-36 text-center font-medium first-letter:uppercase" aria-live="polite">
                {title}
              </p>
              <button type="button" class="btn w-8 px-0!" aria-label="Próximo mês" data-cmd="next-month" onClick={() => setMonth(addMonths(month, 1))}>
                <ChevronRight size={14} aria-hidden="true" />
              </button>
            </div>
          </PanelHeader>
          <div class="grid grid-cols-7 border-b border-line text-center text-xs text-fg-3" aria-hidden="true">
            {WEEKDAYS.map((d) => (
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
                  class={`flex min-h-16 min-w-0 flex-col items-start gap-0.5 p-1 text-left hover:bg-surface sm:min-h-20 sm:p-2 ${day ? 'bg-surface' : 'bg-panel'} ${outside ? 'opacity-45' : ''}`}
                  data-date={date}
                  aria-label={`${formatDate(date)}: ${day ? `${countLabel(day.activities.length)}, ${formatMinutes(day.minutes)}` : 'sem atividades'}`}
                  aria-current={date === today ? 'date' : undefined}
                  onClick={() => Modal.need().then(() => setOpen(date), loadFailed)}
                >
                  <span class={`num text-xs ${date === today ? 'rounded bg-fg px-1 text-canvas' : 'text-fg-2'}`}>{Number(date.slice(8))}</span>
                  {day && (
                    <>
                      <span class="num text-xs font-semibold sm:text-sm">{short(day.minutes)}</span>
                      <span class="text-[10px] text-fg-2 sm:text-xs">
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
            {inMonth.length === 0 ? 'Nenhuma atividade neste mês.' : `${formatMinutes(monthTotal)} neste mês.`}
          </p>
        </section>

        <section class="panel" aria-labelledby="recent-title">
          <PanelHeader id="recent-title" eyebrow="Atividades" title="Recentes">
            <a class="btn" href="#historico" data-cmd="go-historico">
              Ver histórico
            </a>
          </PanelHeader>
          {recent.length === 0 ? (
            <p class="px-5 py-8 text-center text-fg-3">Nenhuma atividade registrada.</p>
          ) : (
            <ul class="divide-y divide-line" aria-label="Atividades recentes">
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
          title={formatDate(open)}
          description={opened!.length ? `${countLabel(opened!.length)}, ${formatMinutes(days.get(open)!.minutes)}` : 'Nenhuma atividade neste dia.'}
        >
          <ul class="-mx-5 mt-4 divide-y divide-line border-t border-line">
            {opened!.map((a) => (
              <ActivityRow key={a.id} activity={a} />
            ))}
          </ul>
        </Modal>
      )}
    </>
  );
}
