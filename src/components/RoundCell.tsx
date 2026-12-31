import { useRef, useState } from 'preact/hooks';
import type { QuestionTopic, Round } from '../db/types';
import { commitDate, formatDate, todayInSaoPaulo } from '../domain/date';
import { commitOptionalInteger } from '../domain/parse';
import { accuracy, checkRound, daysBetween, dueDates, formatAccuracy, passCount, ROUND_LABELS, roundStatus } from '../domain/questions';
import { useTone } from '../state/target';
import { CommitInput } from './CommitInput';

const STATUS_STYLE = {
  late: 'border-danger text-danger',
  today: 'border-warn text-warn',
  upcoming: 'border-line-strong text-fg-2',
};

const NUMBER = 'field num h-7! w-12 px-0.5! text-center placeholder:text-[11px] aria-invalid:border-danger!';

type Draft = { total: string; correct: string };

interface Props {
  topic: QuestionTopic;
  index: number;
  today: string;
  gaps: number[];
  onSave: (round: Round) => void;
}

/**
 * One pass over a topic, typed straight into the table. The two counts are saved together, on Enter or
 * when the focus leaves the pair, so Tab between them never stores half a result. The date saves alone.
 */
export function RoundCell({ topic, index, today, gaps, onSave }: Props) {
  const tone = useTone();
  const round = topic.rounds[index];
  const [draft, setDraft] = useState<Draft | null>(null);
  // Read through a ref so Enter followed by blur cannot save twice.
  const draftRef = useRef<Draft | null>(null);
  const [error, setError] = useState('');

  // A column another topic needs for results from a longer schedule: nothing to do here.
  if (index >= passCount([topic], gaps)) return <span class="text-fg-3">—</span>;

  const due = dueDates(topic.rounds, gaps)[index];
  // The first study isn't a review: it is never late.
  const status = index === 0 && round.total === null ? 'unscheduled' : roundStatus(round, due, today);
  const label =
    status === 'late' ? 'Atrasado' : status === 'today' ? 'Hoje' : status === 'upcoming' ? `${daysBetween(today, due!)} D` : '';
  const ratio = status === 'done' ? accuracy(round.correct!, round.total!) : null;
  const name = `${ROUND_LABELS[index]} de ${topic.topic}`;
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

  const commit = () => {
    const typed = draftRef.current;
    if (typed === null) return;
    const total = commitOptionalInteger(typed.total, 0);
    const correct = commitOptionalInteger(typed.correct, 0);
    if (total === undefined || correct === undefined) return setError('Use apenas números inteiros, a partir de zero.');
    if ((total === null) !== (correct === null)) return setError(total === null ? 'Falta o total de questões.' : 'Falta o número de acertos.');
    if (total !== null && correct! > total) return setError('Os acertos não podem passar do total de questões.');
    if (total === round.total && correct === round.correct) {
      update(null);
      return setError('');
    }
    // Statistics count questions on the pass's date, so a new result is dated today. An erased one
    // hands a review back to the schedule.
    const date =
      total === null
        ? index === 0 ? round.date : null
        : round.total !== null ? round.date : index === 0 ? (round.date ?? todayInSaoPaulo()) : todayInSaoPaulo();
    if (save({ date, total, correct })) update(null);
  };

  const commitTypedDate = (raw: string) => {
    const date = commitDate(raw);
    if (date === undefined) return setError('Data inválida. Use DD/MM/AAAA.');
    if (date !== round.date) save({ ...round, date });
  };

  const input = (key: keyof Draft, label: string, placeholder: string) => (
    <input
      type="text"
      inputMode="numeric"
      autocomplete="off"
      class={NUMBER}
      aria-label={`${name}: ${label}`}
      aria-invalid={error ? true : undefined}
      placeholder={placeholder}
      value={shown[key]}
      onFocus={(e) => e.currentTarget.select()}
      onInput={(e) => {
        setError('');
        update({ ...(draftRef.current ?? shown), [key]: e.currentTarget.value });
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter' && !e.isComposing) commit();
        if (e.key === 'Escape') {
          e.preventDefault();
          update(null);
          setError('');
        }
      }}
    />
  );

  return (
    <div class="flex flex-col items-start gap-0.5 whitespace-nowrap" role="group" aria-label={name}>
      <div
        class="flex items-center gap-1"
        onFocusOut={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) commit();
        }}
      >
        {input('total', 'questões feitas', 'feitas')}
        <span class="text-fg-3" aria-hidden="true">
          /
        </span>
        {input('correct', 'acertos', 'certas')}
      </div>
      <div class="flex items-center gap-1 text-[11px]">
        <CommitInput
          class="num w-[5.5rem] rounded border border-transparent bg-transparent px-0.5 text-fg-3 placeholder:text-fg-3 hover:border-line-strong focus:border-line-strong focus:text-fg pointer-coarse:min-h-11"
          aria-label={`${name}: data`}
          placeholder="data"
          value={formatDate(due)}
          onCommit={commitTypedDate}
        />
        {ratio !== null ? (
          <span class={`num ${tone(ratio)}`}>{formatAccuracy(ratio)}</span>
        ) : (
          label && <span class={`rounded-full border px-2 ${STATUS_STYLE[status as keyof typeof STATUS_STYLE]}`}>{label}</span>
        )}
      </div>
      {error && (
        <p class="max-w-40 text-[11px] whitespace-normal text-danger" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
