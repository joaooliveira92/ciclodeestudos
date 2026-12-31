import { Check, CornerDownLeft, Minus, Plus, Sparkles, TrendingDown, TrendingUp } from 'lucide-preact';
import type { ComponentChildren, RefObject } from 'preact';
import { useContext, useRef, useState } from 'preact/hooks';
import type { QuestionTopic } from '../db/types';
import { formatDecimal } from '../domain/format';
import { accuracy, passCount, ROUND_LABELS } from '../domain/questions';
import { AccuracyTarget, useTone } from '../state/target';
import { AccuracyTicker } from './shadcn-space/number-ticker/number-ticker-04';
import { SubjectMark } from './SubjectMark';
import { common } from '../i18n/common';
import { messages } from '../i18n/locale';

const msg = messages(
  {
    target: (n: number) => `meta ${n}%`,
    less: (what: string) => `Menos ${what}`,
    more: (what: string) => `Mais ${what}`,
    ask: 'Quantas você acertou?',
    perfect: 'Gabaritou!',
    reached: 'Meta batida',
    missing: (n: number) => `${n === 1 ? 'Falta 1 acerto' : `Faltam ${n} acertos`} para a meta`,
    same: (pass: string) => `Igual ao ${pass}`,
    done: 'Feitas',
    doneLabel: 'questões feitas',
    right: 'Certas',
    rightLabel: 'acertos',
    rightCount: (n: number) => `${n} certas`,
    wrongCount: (n: number) => `${n} erradas`,
    keys: '↑ ↓ ajustam · Enter salva · Esc descarta',
  },
  {
    target: (n: number) => `target ${n}%`,
    less: (what: string) => `Decrease ${what}`,
    more: (what: string) => `Increase ${what}`,
    ask: 'How many did you get right?',
    perfect: 'Perfect score!',
    reached: 'Target reached',
    missing: (n: number) => `${n === 1 ? '1 more correct answer' : `${n} more correct answers`} to reach the target`,
    same: (pass: string) => `Same as ${pass}`,
    done: 'Done',
    doneLabel: 'questions done',
    right: 'Correct',
    rightLabel: 'correct answers',
    rightCount: (n: number) => `${n} right`,
    wrongCount: (n: number) => `${n} wrong`,
    keys: '↑ ↓ adjust · Enter saves · Esc discards',
  },
);

export type Draft = { total: string; correct: string };

const whole = (text: string) => (/^\d+$/.test(text.trim()) ? Number(text) : null);

/** One step up or down, never leaving more right answers than questions. */
function step(draft: Draft, key: keyof Draft, by: 1 | -1): Draft {
  const value = Math.max(0, (whole(draft[key]) ?? 0) + by);
  const next = { ...draft, [key]: String(value) };
  const total = whole(next.total) ?? 0;
  const correct = whole(next.correct);
  if (correct !== null && correct > total) {
    if (key === 'correct') next.total = String(correct);
    else next.correct = String(total);
  }
  return next;
}

/**
 * The accuracy as an arc, with a notch where the target is. It pops once when the typed result first
 * reaches the target; one that was already saved as reaching it does not.
 */
function Ring({ ratio, target }: { ratio: number | null; target: number }) {
  const tone = useTone();
  const reached = ratio !== null && ratio * 100 + 1e-9 >= target;
  const [reachedBefore] = useState(reached);
  // The class stays once added: taking it off and putting it back would play the animation again.
  const popped = useRef(false);
  popped.current ||= reached && !reachedBefore;
  return (
    <div class={`relative size-36 [@media(max-height:52rem)]:size-28 ${popped.current ? 'ring-pop' : ''}`}>
      <svg viewBox="0 0 120 120" class="size-full -rotate-90" aria-hidden="true">
        <circle cx="60" cy="60" r="52" fill="none" stroke="var(--line)" stroke-width="9" />
        <circle
          cx="60"
          cy="60"
          r="52"
          fill="none"
          stroke="currentColor"
          stroke-width="9"
          stroke-linecap="round"
          pathLength={100}
          stroke-dasharray="100 100"
          class={`ring-arc ${ratio === null ? 'text-transparent' : tone(ratio)}`}
          style={{ strokeDashoffset: 100 - (ratio ?? 0) * 100, opacity: ratio ? 1 : 0 }}
        />
        <line x1="104" y1="60" x2="120" y2="60" stroke="var(--fg)" stroke-width="2" transform={`rotate(${target * 3.6} 60 60)`} />
      </svg>
      <div class="absolute inset-0 flex flex-col items-center justify-center">
        <AccuracyTicker ratio={ratio} class="text-[17px] leading-none font-semibold tracking-tight" />
        <span class="num mt-1.5 text-[10px] text-fg-3">{msg.target(target)}</span>
      </div>
    </div>
  );
}

/** Where this pass sits among the topic's others, each scored one in its colour. */
function Passes({ topic, index, gaps }: { topic: QuestionTopic; index: number; gaps: number[] }) {
  const tone = useTone();
  return (
    <ol class="flex gap-1.5" aria-hidden="true">
      {ROUND_LABELS.slice(0, passCount([topic], gaps)).map((label, i) => {
        const { total, correct } = topic.rounds[i];
        const color = total === null ? '' : tone(accuracy(correct!, total));
        return (
          <li key={label} class="flex-1 text-center">
            <span class={`block h-1 rounded-full ${color ? `bg-current ${color}` : i === index ? 'bg-fg-3' : 'bg-line-strong'}`} />
            <span class={`mt-1 block text-[10px] ${i === index ? 'font-semibold text-fg' : 'text-fg-3'}`}>{label}</span>
          </li>
        );
      })}
    </ol>
  );
}

interface Props {
  name: string;
  topic: QuestionTopic;
  index: number;
  gaps: number[];
  draft: Draft;
  error: string;
  totalRef: RefObject<HTMLInputElement | null>;
  onDraft: (draft: Draft) => void;
  onEnter: () => void;
  /** The focus left both counts. */
  onLeave: () => void;
  /** The date and where it stands. */
  date: ComponentChildren;
  status: ComponentChildren;
}

/** The popover of a pass: the result typed large, and what it is worth while it is typed. */
export function RoundScorecard({ name, topic, index, gaps, draft, error, totalRef, onDraft, onEnter, onLeave, date, status }: Props) {
  const tone = useTone();
  const target = useContext(AccuracyTarget);
  const total = whole(draft.total);
  const correct = whole(draft.correct);
  const valid = total !== null && correct !== null && total > 0 && correct <= total;
  const ratio = valid ? accuracy(correct, total) : null;
  const missing = valid ? Math.ceil((target * total) / 100 - 1e-9) - correct : 0;

  // The latest earlier pass with a result, to say whether this one did better.
  let before = index - 1;
  while (before >= 0 && !topic.rounds[before].total) before--;
  const then = before < 0 ? null : accuracy(topic.rounds[before].correct!, topic.rounds[before].total!);
  const delta = ratio !== null && then !== null ? (ratio - then) * 100 : null;

  const stepper = (key: keyof Draft, by: 1 | -1, label: string) => {
    const Icon = by > 0 ? Plus : Minus;
    return (
      <button
        type="button"
        // The arrow keys do this from the field, so Tab goes from one count to the other.
        tabIndex={-1}
        class="grid size-7 shrink-0 place-items-center rounded-full text-fg-3 hover:bg-line hover:text-fg pointer-coarse:size-9"
        aria-label={label}
        // The focus stays where it is, so a tap does not count as leaving the counts.
        onPointerDown={(e) => e.preventDefault()}
        onClick={() => onDraft(step(draft, key, by))}
      >
        <Icon size={13} aria-hidden="true" />
      </button>
    );
  };

  const count = (key: keyof Draft, title: string, label: string) => (
    <div class={`rounded-xl border bg-surface/60 p-1.5 focus-within:border-focus ${error ? 'border-danger' : 'border-line'}`}>
      <span class="block text-center text-[10px] font-medium tracking-widest text-fg-3 uppercase" aria-hidden="true">
        {title}
      </span>
      <div class="flex items-center">
        {stepper(key, -1, msg.less(label))}
        <input
          ref={key === 'total' ? totalRef : undefined}
          type="text"
          inputMode="numeric"
          autocomplete="off"
          class="num h-10 w-full min-w-0 bg-transparent text-center text-2xl font-semibold text-fg outline-none placeholder:text-fg-3/50"
          placeholder="0"
          aria-label={`${name}: ${label}`}
          aria-invalid={error ? true : undefined}
          value={draft[key]}
          onFocus={(e) => e.currentTarget.select()}
          onInput={(e) => onDraft({ ...draft, [key]: e.currentTarget.value })}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.isComposing) onEnter();
            if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
              e.preventDefault();
              onDraft(step(draft, key, e.key === 'ArrowUp' ? 1 : -1));
            }
          }}
        />
        {stepper(key, 1, msg.more(label))}
      </div>
    </div>
  );

  return (
    <>
      <div class={`scorecard-glow px-4 pt-4 ${ratio === null ? 'text-fg-3' : tone(ratio)}`}>
        <p class="flex items-center gap-1.5 text-[13px] font-semibold text-fg">
          {topic.subject_id !== null && <SubjectMark id={topic.subject_id} />}
          <span class="min-w-0 flex-1 truncate">{topic.topic}</span>
          {status}
        </p>
        <div class="mt-3">
          <Passes topic={topic} index={index} gaps={gaps} />
        </div>
        <div class="mt-3 flex flex-col items-center">
          <Ring ratio={ratio} target={target} />
          <p class="mt-2 flex h-5 items-center gap-1 text-xs font-medium">
            {!valid ? (
              <span class="font-normal text-fg-3">{msg.ask}</span>
            ) : missing <= 0 ? (
              <>
                <Sparkles size={13} aria-hidden="true" />
                {correct === total ? msg.perfect : msg.reached}
              </>
            ) : (
              msg.missing(missing)
            )}
          </p>
          <p class="flex h-4 items-center gap-1 text-[11px] text-fg-3">
            {delta !== null &&
              (Math.abs(delta) < 0.05 ? (
                msg.same(ROUND_LABELS[before])
              ) : (
                <>
                  {delta > 0 ? <TrendingUp size={12} class="text-ok" aria-hidden="true" /> : <TrendingDown size={12} class="text-danger" aria-hidden="true" />}
                  <span class="num">
                    {delta > 0 ? '+' : '−'}
                    {formatDecimal(Math.round(Math.abs(delta) * 10) / 10)} pts
                  </span>
                  vs {ROUND_LABELS[before]}
                </>
              ))}
          </p>
        </div>
      </div>

      <div class="px-4 pt-2">
        <div
          class="grid grid-cols-2 gap-2"
          onFocusOut={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node | null)) onLeave();
          }}
        >
          {count('total', msg.done, msg.doneLabel)}
          {count('correct', msg.right, msg.rightLabel)}
        </div>

        {/* Right against wrong. */}
        <div class={`mt-3 flex h-1.5 gap-0.5 overflow-hidden rounded-full ${valid ? '' : 'bg-line'}`} aria-hidden="true">
          {valid && (
            <>
              <span class="answer-bar bg-ok" style={{ flexGrow: correct }} />
              <span class="answer-bar bg-danger/70" style={{ flexGrow: total - correct }} />
            </>
          )}
        </div>
        <p class="num mt-1 flex justify-between text-[11px] text-fg-3">
          <span>{valid ? msg.rightCount(correct) : ' '}</span>
          <span>{valid ? msg.wrongCount(total - correct) : ''}</span>
        </p>

        {error && (
          <p class="mt-2 rounded-lg bg-danger/10 px-2.5 py-1.5 text-danger" role="alert">
            {error}
          </p>
        )}

        {/* Stays in reach when a short screen makes the popover scroll. */}
        <div class="sticky bottom-0 -mx-4 mt-1 flex items-center gap-2 bg-panel px-4 py-2">
          {date}
          <button type="button" class="btn-primary h-9! flex-1 gap-1.5" onClick={onEnter}>
            <Check size={14} aria-hidden="true" />
            {common.save}
            <CornerDownLeft size={11} class="opacity-50" aria-hidden="true" />
          </button>
        </div>
        <p class="pb-3 text-center text-[10px] text-fg-3 pointer-coarse:hidden">{msg.keys}</p>
      </div>
    </>
  );
}
