import { CalendarClock, CircleAlert } from 'lucide-preact';
import { EmptyState } from './EmptyState';
import type { ComponentChildren } from 'preact';
import { useMemo } from 'preact/hooks';
import { useDragOrder } from '../state/useDragOrder';
import { useFlip } from '../state/useFlip';
import type { Config, Day, StudyPhase } from '../db/types';
import { PRE_DAILY_CAP, PRE_EMPHASIS_MAX, PRE_EMPHASIS_MIN, phaseDays, phaseEmphasis } from '../domain/phase';
import { isTooShort, raiseWeek, shortBlocks, type buildCycle, type ShortBlocks } from '../domain/calc';
import { commitEmphasis, HOURS_MAX } from '../domain/parse';
import { useKeyCommands } from '../keys/row';
import { toast } from '../state/toast';
import { formatDecimal, formatDelta, unit } from '../domain/format';
import type { bySubject } from '../domain/stats';
import { PanelHeader } from './PanelHeader';
import { SIDE_PANEL } from './SidePanelLayout';
import { SlidingNumber } from './SlidingNumber';
import { SubjectCycleRow } from './SubjectCycleRow';
import { Tip } from './Tip';
import { messages } from '../i18n/locale';
import en from '../locales/en-US/components/GeneratedCyclePanel';
import pt from '../locales/pt-BR/components/GeneratedCyclePanel';

const msg = messages(en, pt);

type Props = Pick<ReturnType<typeof buildCycle>, 'items' | 'totals' | 'minutes' | 'base'> & {
  config: Config;
  days: Day[];
  phase: StudyPhase;
  /** The ledger by subject, as `bySubject` returns it. */
  practice: ReturnType<typeof bySubject>;
  onDayHours: (dayIndex: number, hours: number) => void;
  onEmphasis: (id: number, emphasis: number) => void;
  /** Takes the subject to the place another one holds. */
  onMove: (id: number, over: number) => void;
  /** The button that opens the subject manager. */
  manage: ComponentChildren;
};

function warning(short: ShortBlocks, min: number) {
  if (short.kind === 'emphasis') {
    return `${msg.shortSubjects(min, short.names.join(', '))} ${msg.raiseEmphasis(formatDecimal(short.emphasis))}`;
  }
  const fewer = short.subjects > 0 ? msg.orFewer(short.subjects) : '';
  return `${msg.shortAverage(min)} ${msg.addHours(formatDecimal(short.hours))}${fewer}.`;
}

export function GeneratedCyclePanel({ items, totals, minutes, base, config, days, phase, practice, onDayHours, onEmphasis, onMove, manage }: Props) {
  const rows = useFlip<HTMLOListElement>();
  const proportional = config.scheduling_mode === 'proportional';
  // The typed number of subjects only sizes `proportional` blocks, and not those of a sprint.
  const target = proportional && phase === 'pre' ? config.target_subject_count : null;
  const practiceOf = useMemo(() => new Map(practice.map((row) => [row.id, row])), [practice]);
  const short = shortBlocks(items, base, config);
  const drag = useDragOrder(items.map((i) => i.subject.id), onMove);

  useKeyCommands((command, id, kind) => {
    const index = items.findIndex((i) => i.subject.id === id);
    if (kind !== 'subject' || index < 0) return;
    if (command === 'row-move-up' && index > 0) onMove(id, items[index - 1].subject.id);
    if (command === 'row-move-down' && index < items.length - 1) onMove(id, items[index + 1].subject.id);
    if ((command === 'row-more' || command === 'row-less') && config.scheduling_mode !== 'fixed') {
      const value = commitEmphasis(String(Math.round((items[index].subject.emphasis + (command === 'row-more' ? 0.1 : -0.1)) * 10) / 10));
      if (value !== undefined) onEmphasis(id, value);
    }
  });

  /** Applies the warning's fix, offering to put things back. */
  const fix = (warned: ShortBlocks) => {
    if (warned.kind === 'average') {
      const changed = raiseWeek(phaseDays(days, phase), warned.hours, phase === 'pre' ? PRE_DAILY_CAP : HOURS_MAX);
      changed.forEach((d) => onDayHours(d.day_index, d.net_hours));
      const back = () => changed.forEach((d) => onDayHours(d.day_index, days.find((o) => o.day_index === d.day_index)!.net_hours));
      toast({ title: msg.hoursSet(formatDecimal(warned.hours)), action: { label: msg.undo, run: back } });
    } else {
      const changed = items.filter((i) => isTooShort(i.allocated!, config)).map((i) => i.subject);
      changed.forEach((s) => onEmphasis(s.id, warned.emphasis));
      const back = () => changed.forEach((s) => onEmphasis(s.id, s.emphasis));
      toast({ title: msg.emphasisSet(formatDecimal(warned.emphasis)), action: { label: msg.undo, run: back } });
    }
  };

  const clamped = config.scheduling_mode !== 'fixed' && items.some((i) => phaseEmphasis(i.subject.emphasis, phase) !== i.subject.emphasis);

  return (
    <section class={SIDE_PANEL} aria-labelledby="generated-title">
      <PanelHeader id="generated-title" eyebrow={msg.result} title={msg.title}>
        <div class="flex flex-wrap items-center gap-2">
          {target !== null && target !== items.length && (
            <Tip text={msg.countTip}>
              <span class="num inline-flex items-center gap-2 rounded-full border border-line px-2.5 py-1 text-[11px] text-fg-2">
                <span class="size-1.5 rounded-full bg-warn" aria-hidden="true" />
                <SlidingNumber value={items.length} /> {msg.of} <SlidingNumber value={target} /> {msg.filled}
              </span>
            </Tip>
          )}
          {manage}
        </div>
      </PanelHeader>

      {clamped && (
        <p class="border-b border-line px-5 py-3 text-xs text-fg-2">
          {msg.clamped(formatDecimal(PRE_EMPHASIS_MIN), formatDecimal(PRE_EMPHASIS_MAX))}
        </p>
      )}

      {short && (
        <div class="rise-in space-y-2 border-b border-line px-5 py-3">
          <p class="flex items-start gap-1.5 text-xs font-medium text-warn">
            <CircleAlert class="mt-px size-3.5 shrink-0" aria-hidden="true" />
            {warning(short, config.ideal_min_minutes)}
          </p>
          <button type="button" class="btn" onClick={() => fix(short)}>
            {short.kind === 'average' ? msg.setHours(formatDecimal(short.hours)) : msg.setEmphasis(formatDecimal(short.emphasis))}
          </button>
        </div>
      )}

      {/* Only the rows scroll while the panel is pinned: the title and the totals stay in view. */}
      {items.length === 0 ? (
        <EmptyState icon={CalendarClock} title={msg.emptyTitle}>
          {msg.emptyText}
        </EmptyState>
      ) : (
        <ol ref={rows} class="cycle-list scroll-fade space-y-1 p-2 pinned:min-h-0 pinned:overflow-y-auto pinned:[scrollbar-width:thin]">
          {items.map(({ subject, allocated, signal }, index) => (
            <li key={subject.id} data-flip={subject.id} class="rise-in" style={{ '--i': Math.min(index, 12) }} {...drag.item(subject.id)}>
              <SubjectCycleRow
                subject={subject}
                dragging={drag.dragging}
                allocated={allocated}
                signal={signal}
                base={base}
                config={config}
                done={practiceOf.get(subject.id)!}
                onEmphasis={(emphasis) => onEmphasis(subject.id, emphasis)}
                onMoveUp={index > 0 ? () => onMove(subject.id, items[index - 1].subject.id) : undefined}
                onMoveDown={index < items.length - 1 ? () => onMove(subject.id, items[index + 1].subject.id) : undefined}
              />
            </li>
          ))}
        </ol>
      )}

      {totals !== null && (
        <footer class="mt-auto border-t border-line px-5 py-4">
          <dl class="space-y-1.5">
            <div class="flex justify-between">
              <dt class="text-fg-2">{msg.allocated}</dt>
              <dd class="num"><SlidingNumber value={formatDecimal(totals.total)} /> {unit.minute}</dd>
            </div>
            {/* Set blocks are the cycle's length: there is nothing to compare them with. */}
            {proportional && (
              <>
                <div class="flex justify-between">
                  <dt class="text-fg-2">{msg.length}</dt>
                  <dd class="num"><SlidingNumber value={formatDecimal(Math.round(minutes))} /> {unit.minute}</dd>
                </div>
                <div class="flex justify-between border-t border-line pt-1.5">
                  <dt class="text-fg-2">
                    <Tip text={msg.differenceTip}>
                      <span class="underline decoration-dotted underline-offset-4">{msg.difference}</span>
                    </Tip>
                  </dt>
                  <dd class={`num ${totals.delta === 0 ? '' : 'text-warn'}`}><SlidingNumber value={formatDelta(totals.delta)} /></dd>
                </div>
              </>
            )}
          </dl>
        </footer>
      )}
    </section>
  );
}
