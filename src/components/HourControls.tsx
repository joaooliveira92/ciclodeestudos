import { Minus, Plus } from 'lucide-preact';
import { formatDecimal, formatForInput } from '../domain/format';
import { clampHours, commitHours, HOURS_MAX } from '../domain/parse';
import { CommitInput } from './CommitInput';
import { messages } from '../i18n/locale';

const msg = messages(
  {
    less: (name: string) => `Menos meia hora em ${name}`,
    hours: (name: string) => `Horas em ${name}`,
    more: (name: string) => `Mais meia hora em ${name}`,
  },
  {
    less: (name: string) => `Half an hour less on ${name}`,
    hours: (name: string) => `Hours on ${name}`,
    more: (name: string) => `Half an hour more on ${name}`,
  },
);

interface Props {
  hours: number;
  /** Names the control, e.g. "Segunda". */
  name: string;
  onChange: (hours: number) => void;
}

/**
 * One block per hour, filled from the bottom, or from the left when `horizontal`. Hovering previews
 * the value a click would set. A pointer shortcut only: the stepper and input beside it are the
 * keyboard and screen reader controls.
 */
export function HourBlocks({ hours, scale, onChange, name, horizontal }: Props & { scale: number; horizontal?: boolean }) {
  return (
    <div class={`hour-blocks flex h-full ${horizontal ? 'hour-blocks-row' : 'flex-col-reverse'} ${scale > 12 ? 'gap-px' : 'gap-[3px]'}`} aria-hidden="true">
      {Array.from({ length: scale }, (_, i) => {
        const level = i + 1;
        // Clicking the top block again removes it, which is how a day gets back to zero.
        const removes = hours === level;
        const next = removes ? level - 1 : level;
        return (
          <button
            key={level}
            type="button"
            tabIndex={-1}
            data-block={name}
            data-level={level}
            data-removes={removes || undefined}
            title={hoursLabel(next)}
            class="hour-block min-h-0 min-w-0 flex-1 rounded-[3px]"
            style={{ '--fill': `${Math.min(1, Math.max(0, hours - i)) * 100}%`, '--i': i }}
            onClick={() => onChange(next)}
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
      <button type="button" class="btn h-9! w-7 shrink-0 px-0!" disabled={hours <= 0} onClick={() => step(-0.5)} aria-label={msg.less(name)}>
        <Minus size={14} aria-hidden="true" />
      </button>
      <CommitInput
        class="field num w-12 min-w-0 px-0! text-center"
        inputMode="decimal"
        aria-label={msg.hours(name)}
        value={formatForInput(hours)}
        onCommit={(raw) => {
          const next = commitHours(raw);
          if (next !== undefined) onChange(next);
        }}
      />
      <button type="button" class="btn h-9! w-7 shrink-0 px-0!" disabled={hours >= HOURS_MAX} onClick={() => step(0.5)} aria-label={msg.more(name)}>
        <Plus size={14} aria-hidden="true" />
      </button>
    </div>
  );
}

export const hoursLabel = (hours: number) => `${formatDecimal(hours)} h`;
