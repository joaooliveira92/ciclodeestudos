import { Popover } from '@base-ui/react/popover';
import { Tooltip } from '@base-ui/react/tooltip';
import { useRef, useState } from 'preact/hooks';
import type { QuestionTopic, Round } from '../db/types';
import { formatDate, todayInSaoPaulo } from '../domain/date';
import { commitOptionalInteger } from '../domain/parse';
import { accuracy, checkRound, daysBetween, dueDates, formatAccuracy, passCount, ROUND_LABELS, roundStatus } from '../domain/questions';
import { Plus } from 'lucide-preact';
import { TooltipContent } from '@/components/ui/tooltip';
import { useTone } from '../state/target';
import { DatePicker } from './DatePicker';
import { SlidingNumber } from './SlidingNumber';

const STATUS_STYLE = {
  late: 'bg-danger/10 font-medium text-danger',
  today: 'bg-warn/10 font-medium text-warn',
  upcoming: 'text-fg-3',
};

const NUMBER = 'field num h-8! w-full text-center aria-invalid:border-danger!';
const CHIP = 'num inline-flex h-7 min-w-16 items-center justify-center gap-1 rounded-md border border-transparent px-2 text-xs hover:border-line-strong data-[popup-open]:border-line-strong data-[popup-open]:bg-surface pointer-coarse:min-h-11';

type Draft = { total: string; correct: string };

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
    status === 'late' ? 'Atrasado' : status === 'today' ? 'Hoje' : status === 'upcoming' ? `em ${daysBetween(today, due!)} d` : '';
  const ratio = status === 'done' ? accuracy(round.correct!, round.total!) : null;
  const name = `${ROUND_LABELS[index]} de ${topic.topic}`;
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
    if (total === undefined || correct === undefined) return refuse('Use apenas números inteiros, a partir de zero.');
    if ((total === null) !== (correct === null)) return refuse(total === null ? 'Falta o total de questões.' : 'Falta o número de acertos.');
    if (total !== null && correct! > total) return refuse('Os acertos não podem passar do total de questões.');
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

  const input = (key: keyof Draft, label: string, placeholder: string) => (
    <input
      ref={key === 'total' ? totalRef : undefined}
      type="text"
      inputMode="numeric"
      autocomplete="off"
      class={NUMBER}
      placeholder={placeholder}
      aria-label={`${name}: ${label}`}
      aria-invalid={error ? true : undefined}
      value={shown[key]}
      onFocus={(e) => e.currentTarget.select()}
      onInput={(e) => {
        setError('');
        update({ ...(draftRef.current ?? shown), [key]: e.currentTarget.value });
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter' && !e.isComposing && commit()) setOpen(false);
      }}
    />
  );

  const short = due && formatDate(due).slice(0, 5);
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
        Lançar
      </span>
    ) : (
      <span class="text-fg-3">·</span>
    );
  const details = [
    due ? formatDate(due) : 'sem data',
    ratio !== null ? `${round.correct} de ${round.total} acertos (${formatAccuracy(ratio)})` : label.toLowerCase(),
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
            aria-label={`${name}, ${details}`}
          >
            {chip}
          </Popover.Trigger>
          <TooltipContent>{details}</TooltipContent>
        </Tooltip.Root>
        <Popover.Portal>
          <Popover.Positioner className="z-30" sideOffset={6} collisionPadding={8}>
            <Popover.Popup className="floating w-60 rounded-lg border border-line-strong bg-panel p-3 text-xs shadow-lg" initialFocus={totalRef} aria-label={name}>
              <p class="font-medium text-fg-2">
                {ROUND_LABELS[index]} · <span class="break-words text-fg">{topic.topic}</span>
              </p>
              <div
                class="mt-2 grid grid-cols-2 gap-2"
                onFocusOut={(e) => {
                  if (!e.currentTarget.contains(e.relatedTarget as Node | null)) commit();
                }}
              >
                <label class="space-y-1 text-fg-3">
                  <span>Feitas</span>
                  {input('total', 'questões feitas', '0')}
                </label>
                <label class="space-y-1 text-fg-3">
                  <span>Certas</span>
                  {input('correct', 'acertos', '0')}
                </label>
              </div>
              <div class="mt-2 flex items-center justify-between gap-2">
                <DatePicker
                  label={`${name}: data`}
                  class="field h-8! min-w-32"
                  placeholder="sem data"
                  value={due}
                  clearable={round.date !== null}
                  onChange={pickDate}
                />
                {ratio !== null ? (
                  <span class={`num text-[13px] font-medium ${tone(ratio)}`}>{formatAccuracy(ratio)}</span>
                ) : (
                  label && <span class={`rounded px-1 ${STATUS_STYLE[status as keyof typeof STATUS_STYLE]}`}>{label}</span>
                )}
              </div>
              {error ? (
                <p class="mt-2 text-danger" role="alert">
                  {error}
                </p>
              ) : (
                <p class="mt-2 text-[11px] text-fg-3">Enter salva · Esc descarta</p>
              )}
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    </div>
  );
}
