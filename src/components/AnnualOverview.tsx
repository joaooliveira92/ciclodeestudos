import { ChevronLeft, ChevronRight } from 'lucide-preact';
import { useContext, useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { Activity, StudyLogEntry, Subject } from '../db/types';
import { formatMinutes } from '../domain/activity';
import { compareYears, currentStreak, heatYear, leadingCells, longestStreak, studiedDays, yearTotals, type HeatDay, type Streak } from '../domain/annual';
import { addDays } from '../domain/calendar';
import { formatDate } from '../domain/date';
import { formatDecimal } from '../domain/format';
import { formatAccuracy } from '../domain/questions';
import type { Bucket } from '../domain/stats';
import { useToday } from '../state/useToday';
import { ActivityRow } from './ActivityRow';
import { PanelHeader } from './PanelHeader';
import { SubjectColors, SubjectMark } from './SubjectMark';

const MONTHS = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
/** Every other one is named, to fit beside cells this small. */
const WEEKDAYS = ['Seg', '', 'Qua', '', 'Sex', '', 'Dom'];
const CELL = 'size-[13px] rounded-[3px]';

const fill = (level: number) => (level ? { background: `color-mix(in srgb, var(--series) ${level * 25}%, var(--line))` } : undefined);
const count = (days: number) => (days === 1 ? '1 dia' : `${formatDecimal(days)} dias`);
const span = (streak: Streak | null) => (!streak ? 'Nenhum dia estudado.' : streak.from === streak.to ? formatDate(streak.from) : `${formatDate(streak.from)} a ${formatDate(streak.to)}`);
const signed = (value: number, text: string) => `${value > 0 ? '+' : value < 0 ? '−' : ''}${text}`;

function Figure({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div class="rounded-lg border border-line px-4 py-3">
      <dt class="text-xs text-fg-2">{label}</dt>
      <dd class="num mt-1">
        <span class="block text-xl font-medium">{value}</span>
        {hint && <span class="mt-1 block text-[11px] text-fg-3">{hint}</span>}
      </dd>
    </div>
  );
}

/** One square a day, a column a week. One tab stop; the arrows walk the days. */
function Heatmap({ days, year, today, selected, onSelect }: { days: HeatDay[]; year: number; today: string; selected: string | null; onSelect: (date: string) => void }) {
  const grid = useRef<HTMLDivElement>(null);
  const lead = leadingCells(year);
  const [focused, setFocused] = useState<string | null>(null);
  const holds = (date: string | null) => (date?.startsWith(`${year}-`) ? date : null);
  const stop = holds(focused) ?? holds(selected) ?? holds(today) ?? `${year}-01-01`;
  const scroller = useRef<HTMLDivElement>(null);

  // On a narrow screen the year doesn't fit: open it on the weeks up to today, or on January.
  useLayoutEffect(() => {
    const box = scroller.current!;
    const cell = box.querySelector(`[data-date="${today}"]`);
    box.scrollLeft = cell ? box.scrollLeft + cell.getBoundingClientRect().right - box.getBoundingClientRect().right + 24 : 0;
  }, [year]);

  const onKeyDown = (e: KeyboardEvent) => {
    const by = { ArrowUp: -1, ArrowDown: 1, ArrowLeft: -7, ArrowRight: 7 }[e.key];
    if (by === undefined || e.ctrlKey || e.metaKey || e.altKey) return;
    e.preventDefault();
    const next = addDays(stop, by);
    grid.current?.querySelector<HTMLButtonElement>(`[data-date="${next}"]`)?.focus();
  };

  return (
    <div ref={scroller} class="overflow-x-auto pb-1">
      <div class="inline-grid grid-cols-[auto_auto] gap-x-2 gap-y-1 p-1 text-[10px] text-fg-3">
        <span />
        <div class="grid grid-flow-col gap-[3px]" style={{ gridAutoColumns: '13px' }} aria-hidden="true">
          {MONTHS.map((month, i) => {
            const first = days.findIndex((d) => d.date === `${year}-${String(i + 1).padStart(2, '0')}-01`);
            return (
              <span key={month} class="whitespace-nowrap" style={{ gridColumnStart: Math.floor((first + lead) / 7) + 1, gridRowStart: 1 }}>
                {month}
              </span>
            );
          })}
        </div>
        <div class="grid grid-rows-7 gap-[3px] leading-[13px]" aria-hidden="true">
          {WEEKDAYS.map((day, i) => (
            <span key={i} class="h-[13px]">
              {day}
            </span>
          ))}
        </div>
        <div ref={grid} class="grid grid-flow-col grid-rows-7 gap-[3px]" style={{ gridAutoColumns: '13px' }} role="group" aria-label={`Dias de ${year}`} onKeyDown={onKeyDown} data-year-heat>
          {days.map((d, i) => {
            const label = `${formatDate(d.date)}: ${d.minutes ? formatMinutes(d.minutes) : 'sem estudo'}`;
            return (
              <button
                key={d.date}
                type="button"
                class={`${CELL} bg-line hover:ring-1 hover:ring-fg-2 ${d.date > today ? 'opacity-40' : ''} ${d.date === selected ? 'ring-2 ring-fg' : d.date === today ? 'ring-1 ring-fg-2' : ''}`}
                style={{ ...fill(d.level), gridRowStart: i === 0 ? lead + 1 : undefined }}
                tabIndex={d.date === stop ? 0 : -1}
                aria-label={label}
                aria-pressed={d.date === selected}
                title={label}
                data-date={d.date}
                data-level={d.level}
                onFocus={() => setFocused(d.date)}
                onClick={() => onSelect(d.date)}
              />
            );
          })}
        </div>
      </div>
    </div>
  );
}

/** What was recorded on one day: the time by subject, which includes hours typed by hand, then the sessions. */
function DayDetails({ date, subjects, log, activities }: { date: string; subjects: Subject[]; log: StudyLogEntry[]; activities: Activity[] }) {
  const colors = useContext(SubjectColors);
  const entries = log.filter((e) => e.date === date);
  const sessions = activities.filter((a) => a.date === date);
  const total = entries.reduce((sum, e) => sum + e.minutes, 0);
  return (
    <div class="border-t border-line" role="region" aria-label={`Detalhes de ${formatDate(date)}`}>
      <p class="num px-5 pt-3 font-semibold" role="status">
        {formatDate(date)}: {total ? formatMinutes(total) : 'sem estudo registrado'}
      </p>
      {entries.length > 0 && (
        <ul class="space-y-1 px-5 py-2 text-[13px]" aria-label="Tempo por disciplina no dia">
          {entries.map((e) => (
            <li key={e.subject_id} class="flex justify-between gap-3">
              <span class="min-w-0 break-words">
                {colors.has(e.subject_id) && <SubjectMark id={e.subject_id} class="mr-2" />}
                {subjects.find((s) => s.id === e.subject_id)?.name.trim() || 'Sem nome'}
              </span>
              <span class="num shrink-0 text-fg-2">{formatMinutes(e.minutes)}</span>
            </li>
          ))}
        </ul>
      )}
      {sessions.length > 0 && (
        <ul class="divide-y divide-line border-t border-line" aria-label="Atividades do dia">
          {sessions.map((a) => (
            <ActivityRow key={a.id} activity={a} />
          ))}
        </ul>
      )}
      {sessions.length === 0 && <p class="px-5 pb-3 text-xs text-fg-2">Nenhuma atividade neste dia.</p>}
    </div>
  );
}

interface Props {
  subjects: Subject[];
  studyLog: StudyLogEntry[];
  activities: Activity[];
  /** Every dated set of questions: ledger passes, sessions and mock exams. */
  passes: Bucket[];
}

export function AnnualOverview({ subjects, studyLog, activities, passes }: Props) {
  const today = useToday();
  const current = Number(today.slice(0, 4));
  // Null follows today, also past New Year.
  const [chosen, setYear] = useState<number | null>(null);
  const year = chosen ?? current;
  const [selected, setSelected] = useState<string | null>(null);

  // Both lists come ordered by date.
  const first = Math.min(current, ...[studyLog[0]?.date, activities[0]?.date, ...passes.map((p) => p.date)].flatMap((d) => (d ? [Number(d.slice(0, 4))] : [])));
  const studied = studiedDays(studyLog, today);
  const days = heatYear(studied, year);
  const totals = yearTotals(studyLog, activities, passes, year);
  const versus = compareYears(studyLog, year, today);
  const inYear = longestStreak(studied, `${year}-01-01`, `${year}-12-31`);
  const ever = longestStreak(studied);
  const daysStudied = days.filter((d) => d.minutes > 0).length;

  const go = (by: 1 | -1) => {
    setYear(year + by === current ? null : year + by);
    setSelected(null);
  };

  return (
    <>
      <section class="panel" aria-labelledby="annual-title">
        <PanelHeader id="annual-title" eyebrow="Atividades" title="Visão anual">
          <div class="flex items-center gap-2">
            <button type="button" class="btn w-8 px-0!" aria-label="Ano anterior" disabled={year <= first} onClick={() => go(-1)}>
              <ChevronLeft size={14} aria-hidden="true" />
            </button>
            <p class="num min-w-14 text-center font-semibold" aria-live="polite">
              {year}
            </p>
            <button type="button" class="btn w-8 px-0!" aria-label="Próximo ano" disabled={year >= current} onClick={() => go(1)}>
              <ChevronRight size={14} aria-hidden="true" />
            </button>
          </div>
        </PanelHeader>
        <div class="space-y-3 p-5">
          <dl class="grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label="Totais do ano">
            <Figure label="Tempo" value={formatMinutes(totals.minutes)} hint={`${count(daysStudied)} com estudo`} />
            <Figure
              label="Exercícios"
              value={formatDecimal(totals.exercises)}
              hint={totals.exercises ? `${formatDecimal(totals.correct)} acertos` : undefined}
            />
            <Figure label="Páginas" value={formatDecimal(totals.pages)} hint="lidas nas atividades" />
            <Figure
              label="Eficiência"
              value={formatAccuracy(totals.efficiency)}
              hint={totals.efficiency === null ? 'Sem sessões cronometradas.' : `foco ÷ (foco + pausas), ${totals.timed} de ${totals.sessions} atividades`}
            />
          </dl>
          <div class="rounded-lg border border-line px-4 py-3" role="group" aria-label="Comparação com o ano anterior">
            <p class="text-xs text-fg-2">
              {versus.partial
                ? `Tempo até hoje, comparado com ${year - 1} até ${formatDate(versus.previousTo).slice(0, 5)}`
                : `Tempo de ${year} comparado com ${year - 1}`}
            </p>
            <p class="num mt-1 font-medium">
              {versus.previous === 0
                ? `Sem base de comparação: nenhum tempo ${versus.partial ? 'no mesmo período de' : 'em'} ${year - 1}.`
                : `${signed(versus.delta, formatMinutes(Math.abs(versus.delta)))} (${signed(versus.delta, formatAccuracy(Math.abs(versus.change!)))}) · ${formatMinutes(versus.minutes)} contra ${formatMinutes(versus.previous)}`}
            </p>
          </div>
          <dl class="grid gap-3 sm:grid-cols-3" aria-label="Sequências">
            <Figure label={`Maior sequência em ${year}`} value={count(inYear?.days ?? 0)} hint={span(inYear)} />
            <Figure label="Maior sequência de todas" value={count(ever?.days ?? 0)} hint={span(ever)} />
            <Figure label="Sequência atual" value={count(currentStreak(studied, today))} hint="Dias seguidos até hoje ou ontem." />
          </dl>
        </div>
      </section>

      <section class="panel" aria-labelledby="heat-title">
        <PanelHeader id="heat-title" eyebrow="Constância" title="Tempo de estudo por dia">
          <p class="flex items-center gap-1 text-[11px] text-fg-3" aria-hidden="true">
            Menos
            {[0, 1, 2, 3, 4].map((level) => (
              <span key={level} class={`${CELL} bg-line`} style={fill(level)} />
            ))}
            Mais
          </p>
        </PanelHeader>
        <div class="px-4 py-3">
          <Heatmap days={days} year={year} today={today} selected={selected} onSelect={setSelected} />
        </div>
        {selected ? (
          <DayDetails date={selected} subjects={subjects} log={studyLog} activities={activities} />
        ) : (
          <p class="border-t border-line px-5 py-3 text-xs text-fg-2">Escolha um dia para ver o que foi registrado.</p>
        )}
      </section>
    </>
  );
}
