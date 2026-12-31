import { Popover } from '@base-ui/react/popover';
import { Tooltip } from '@base-ui/react/tooltip';
import { useRef, useState } from 'preact/hooks';
import type { QuestionTopic, Round } from '../db/types';
import { formatDate, formatDayMonth, todayInSaoPaulo } from '../domain/date';
import { commitOptionalInteger } from '../domain/parse';
import { accuracy, checkRound, daysBetween, dueDates, formatAccuracy, passCount, ROUND_LABELS, roundStatus } from '../domain/questions';
import { Plus } from 'lucide-preact';
import { TooltipContent } from '@/components/ui/tooltip';
import { useTone } from '../state/target';
import { DatePicker } from './DatePicker';
import { RoundScorecard, type Draft } from './RoundScorecard';
import { SlidingNumber } from './SlidingNumber';
import { messages } from '../i18n/locale';

const msg = messages(
  {
    late: 'Atrasado',
    today: 'Hoje',
    inDays: (n: number) => `em ${n} d`,
    name: (pass: string, topic: string) => `${pass} de ${topic}`,
    integers: 'Use apenas números inteiros, a partir de zero.',
    missingTotal: 'Falta o total de questões.',
    missingCorrect: 'Falta o número de acertos.',
    tooMany: 'Os acertos não podem passar do total de questões.',
    record: 'Lançar',
    noDate: 'sem data',
    score: (correct: number | null, total: number | null) => `${correct} de ${total} acertos`,
    dateOf: (name: string) => `${name}: data`,
  },
  {
    late: 'Late',
    today: 'Today',
    inDays: (n: number) => `in ${n} d`,
    name: (pass: string, topic: string) => `${pass} of ${topic}`,
    integers: 'Use whole numbers only, zero or more.',
    missingTotal: 'The number of questions is missing.',
    missingCorrect: 'The number of correct answers is missing.',
    tooMany: 'Correct answers can’t exceed the number of questions.',
    record: 'Record',
    noDate: 'no date',
    score: (correct: number | null, total: number | null) => `${correct} of ${total} correct`,
    dateOf: (name: string) => `${name}: date`,
  },
);

const STATUS_STYLE = {
  late: 'bg-danger/10 font-medium text-danger',
  today: 'bg-warn/10 font-medium text-warn',
  upcoming: 'text-fg-3',
};

const CHIP = 'num inline-flex h-7 min-w-16 items-center justify-center gap-1 rounded-md border border-transparent px-2 text-xs hover:border-line-strong data-[popup-open]:border-line-strong data-[popup-open]:bg-surface pointer-coarse:min-h-11';

interface Props {
  topic: QuestionTopic;
  index: number;
  today: string;
  gaps: number[];
  onSave: (round: Round) => void;
}

/**
 * One pass over a topic: a single value in the table, with a tooltip for its date and a popover to type
 * the result. The two counts are saved together, on Enter, when the focus leaves the pair or when the
 * popover closes, so Tab between them never stores half a result. The date saves alone.
 */
export function RoundCell({ topic, index, today, gaps, onSave }: Props) {
  const tone = useTone();
  const round = topic.rounds[index];
  const [draft, setDraft] = useState<Draft | null>(null);
  // Read through a ref so Enter followed by blur cannot save twice.
  const draftRef = useRef<Draft | null>(null);
  const [error, setError] = useState('');
  const [open, setOpen] = useState(false);
  const totalRef = useRef<HTMLInputElement>(null);

  // A column another topic needs for results from a longer schedule: nothing to do here.
  if (index >= passCount([topic], gaps)) return <span class="text-fg-3">—</span>;

  const due = dueDates(topic.rounds, gaps)[index];
  // The first study isn't a review: it is never late.
  const status = index === 0 && round.total === null ? 'unscheduled' : roundStatus(round, due, today);
  const label =
    status === 'late' ? msg.late : status === 'today' ? msg.today : status === 'upcoming' ? msg.inDays(daysBetween(today, due!)) : '';
  const ratio = status === 'done' ? accuracy(round.correct!, round.total!) : null;
  const name = msg.name(ROUND_LABELS[index], topic.topic);
  const next = topic.rounds.reduce((after, r, i) => (r.total === null ? after : i + 1), 0);
  const shown = draft ?? { total: String(round.total ?? ''), correct: String(round.correct ?? '') };

  const update = (next: Draft | null) => {
    draftRef.current = next;
    setDraft(next);
  };

  /** Stores the pass, or says why not and leaves the typed values in place. */
  const save = (next: Round) => {
    const checked = checkRound(topic.rounds, index, next, todayInSaoPaulo(), gaps);
    if ('error' in checked) {
      setError(checked.error);
      return false;
    }
    setError('');
    onSave(checked.round);
    return true;
  };

  const refuse = (message: string) => {
    setError(message);
    return false;
  };

  /** False when the typed values are refused. */
  const commit = (): boolean => {
    const typed = draftRef.current;
    if (typed === null) return true;
    const total = commitOptionalInteger(typed.total, 0);
    const correct = commitOptionalInteger(typed.correct, 0);
    if (total === undefined || correct === undefined) return refuse(msg.integers);
    if ((total === null) !== (correct === null)) return refuse(total === null ? msg.missingTotal : msg.missingCorrect);
    if (total !== null && correct! > total) return refuse(msg.tooMany);
    if (total === round.total && correct === round.correct) {
      update(null);
      setError('');
      return true;
    }
    // Statistics count questions on the pass's date, so a new result is dated today. An erased one
    // hands a review back to the schedule.
    const date =
      total === null
        ? index === 0 ? round.date : null
        : round.total !== null ? round.date : index === 0 ? (round.date ?? todayInSaoPaulo()) : todayInSaoPaulo();
    if (!save({ date, total, correct })) return false;
    update(null);
    return true;
  };

  const pickDate = (date: string | null) => {
    if (date !== round.date) save({ ...round, date });
  };

  const short = due && formatDayMonth(due);
  const chip =
    ratio !== null ? (
      <span class={`font-medium ${tone(ratio)}`}><SlidingNumber value={formatAccuracy(ratio)} /></span>
    ) : status === 'late' || status === 'today' ? (
      <span class={`rounded px-1.5 font-sans ${STATUS_STYLE[status]}`}>{label}</span>
    ) : short ? (
      <span class={index === next ? 'text-fg-2' : 'text-fg-3'}>{short}</span>
    ) : index === next ? (
      <span class="inline-flex items-center gap-1 font-sans text-fg-2">
        <Plus size={12} aria-hidden="true" />
        {msg.record}
      </span>
    ) : (
      <span class="text-fg-3">·</span>
    );
  const details = [
    due ? formatDate(due) : msg.noDate,
    ratio !== null ? `${msg.score(round.correct, round.total)} (${formatAccuracy(ratio)})` : label.toLowerCase(),
  ]
    .filter(Boolean)
    .join(' · ');

  const change = (next: boolean, event: Popover.Root.ChangeEventDetails) => {
    if (!next) {
      if (event.reason === 'escape-key') update(null);
      // A refused result keeps the popover up, with the reason; Esc discards it.
      else if (!commit()) return event.cancel();
      setError('');
    }
    setOpen(next);
  };

  return (
    <div class="whitespace-nowrap" role="group" aria-label={name}>
      <Popover.Root open={open} onOpenChange={change}>
        <Tooltip.Root disabled={open}>
          <Popover.Trigger
            render={<Tooltip.Trigger delay={300} />}
            className={CHIP}
            data-next-round={index === next || undefined}
            aria-label={`${name}, ${details}`}
          >
            {chip}
          </Popover.Trigger>
          <TooltipContent>{details}</TooltipContent>
        </Tooltip.Root>
        <Popover.Portal>
          {/* The bottom padding keeps it off the timer bar. A phone has no room beside a cell: there it is a sheet. */}
          <Popover.Positioner className="z-30 max-sm:fixed! max-sm:inset-x-2! max-sm:top-auto! max-sm:bottom-2! max-sm:z-40! max-sm:transform-none!" sideOffset={6} collisionPadding={{ top: 8, left: 8, right: 8, bottom: 64 }}>
            <Popover.Popup
              class="floating scorecard max-h-(--available-height) w-80 max-sm:max-h-[calc(100dvh-1rem)] max-sm:w-full overflow-auto rounded-2xl border border-line-strong bg-panel text-xs shadow-2xl shadow-black/50"
              initialFocus={totalRef}
              aria-label={name}
            >
              <RoundScorecard
                name={name}
                topic={topic}
                index={index}
                gaps={gaps}
                draft={shown}
                error={error}
                totalRef={totalRef}
                onDraft={(typed) => {
                  setError('');
                  update(typed);
                }}
                onEnter={() => {
                  if (commit()) setOpen(false);
                }}
                onLeave={commit}
                status={label && <span class={`rounded px-1.5 py-0.5 text-[11px] font-medium ${STATUS_STYLE[status as keyof typeof STATUS_STYLE]}`}>{label}</span>}
                date={
                  <DatePicker
                    label={msg.dateOf(name)}
                    class="field h-9! min-w-34"
                    placeholder={msg.noDate}
                    value={due}
                    clearable={round.date !== null}
                    onChange={pickDate}
                  />
                }
              />
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    </div>
  );
}
