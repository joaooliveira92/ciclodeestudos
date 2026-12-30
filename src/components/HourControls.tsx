import { Minus, Plus } from 'lucide-preact';
import { formatDecimal, formatForInput } from '../domain/format';
import { clampHours, commitHours, HOURS_MAX } from '../domain/parse';
import { CommitInput } from './CommitInput';

interface Props {
  hours: number;
  /** Names the control, e.g. "Segunda". */
  name: string;
  onChange: (hours: number) => void;
}

/**
 * One block per hour, stacked from the bottom. A pointer shortcut only: the stepper and input
 * below are the keyboard and screen reader controls.
 */
export function HourBlocks({ hours, scale, onChange, name }: Props & { scale: number }) {
  return (
    <div class="flex h-full flex-col-reverse gap-[3px]" aria-hidden="true">
      {Array.from({ length: scale }, (_, i) => {
        const level = i + 1;
        const fill = Math.min(1, Math.max(0, hours - i)) * 100;
        return (
          <button
            key={level}
            type="button"
            tabIndex={-1}
            data-block={name}
            data-level={level}
            title={`${level} h`}
            class="min-h-0 flex-1 rounded-[3px] border border-line hover:border-fg-2"
            style={{ background: `linear-gradient(to top, var(--fg) ${fill}%, transparent ${fill}%)` }}
            // Clicking the top block again removes it, which is how a day gets back to zero.
            onClick={() => onChange(hours === level ? level - 1 : level)}
          />
        );
      })}
    </div>
  );
}

export function HourStepper({ hours, name, onChange }: Props) {
  const step = (delta: number) => onChange(clampHours(hours + delta));
  return (
    <div class="flex items-stretch justify-center gap-0.5">
      <button type="button" class="btn h-9! w-7 shrink-0 px-0!" disabled={hours <= 0} onClick={() => step(-0.5)} aria-label={`Menos meia hora em ${name}`}>
        <Minus size={14} aria-hidden="true" />
      </button>
      <CommitInput
        class="field num w-12 min-w-0 px-0! text-center"
        inputMode="decimal"
        aria-label={`Horas em ${name}`}
        value={formatForInput(hours)}
        onCommit={(raw) => {
          const next = commitHours(raw);
          if (next !== undefined) onChange(next);
        }}
      />
      <button type="button" class="btn h-9! w-7 shrink-0 px-0!" disabled={hours >= HOURS_MAX} onClick={() => step(0.5)} aria-label={`Mais meia hora em ${name}`}>
        <Plus size={14} aria-hidden="true" />
      </button>
    </div>
  );
}

export const hoursLabel = (hours: number) => `${formatDecimal(hours)} h`;
