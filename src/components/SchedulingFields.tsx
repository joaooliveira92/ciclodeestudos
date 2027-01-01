import { useState } from 'preact/hooks';
import { Button } from '@/components/ui/button';
import { Field, FieldDescription, FieldLabel } from '@/components/ui/field';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { BLOCK_PRESETS, SCHEDULING_MODES, type SchedulingMode } from '../db/types';
import { unit } from '../domain/format';
import { commitBlockMinutes } from '../domain/parse';
import { messages } from '../i18n/locale';
import en from '../locales/en-US/components/SchedulingFields';
import pt from '../locales/pt-BR/components/SchedulingFields';
import { CommitInput } from './CommitInput';

const msg = messages(en, pt);

interface Props {
  mode: SchedulingMode;
  /** Shown, and reported, even while `proportional` leaves it unused. */
  block: number;
  onChange: (mode: SchedulingMode, block: number) => void;
}

/** How blocks are sized: asked in the set-up, changed on the cycle's page. */
export function SchedulingFields({ mode, block, onChange }: Props) {
  /** Whether the custom length was asked for; a length that is no preset shows it anyway. */
  const [asked, setAsked] = useState(false);
  const custom = asked || !(BLOCK_PRESETS as readonly number[]).includes(block);
  return (
    <div class="space-y-3">
      <RadioGroup aria-label={msg.title} className="gap-2 sm:grid-cols-3" value={mode} onValueChange={(next) => onChange(next as SchedulingMode, block)}>
        {SCHEDULING_MODES.map((value) => (
          <FieldLabel key={value} htmlFor={`scheduling-${value}`} className="cursor-pointer border-line-strong transition-colors has-data-checked:border-fg dark:has-data-checked:border-fg">
            <Field orientation="horizontal" className="items-start">
              <RadioGroupItem value={value} id={`scheduling-${value}`} aria-label={msg.modes[value]} />
              <span>
                {msg.modes[value]}
                <FieldDescription className="mt-1 text-xs font-normal">{msg.hints[value]}</FieldDescription>
              </span>
            </Field>
          </FieldLabel>
        ))}
      </RadioGroup>
      {mode !== 'proportional' && (
        <div class="flex flex-wrap items-center gap-2">
          <span class="mr-1 text-xs text-fg-2">{msg.block}</span>
          {BLOCK_PRESETS.map((minutes) => (
            <Button
              key={minutes}
              variant={!custom && block === minutes ? 'default' : 'outline'}
              aria-pressed={!custom && block === minutes}
              onClick={() => {
                setAsked(false);
                onChange(mode, minutes);
              }}
            >
              {minutes} {unit.minute}
            </Button>
          ))}
          <Button variant={custom ? 'default' : 'outline'} aria-pressed={custom} onClick={() => setAsked(true)}>
            {msg.other}
          </Button>
          {custom && (
            <CommitInput
              class="field num w-20 text-right"
              inputMode="numeric"
              aria-label={msg.custom}
              value={String(block)}
              onCommit={(raw) => {
                const minutes = commitBlockMinutes(raw);
                if (minutes !== undefined) onChange(mode, minutes);
              }}
            />
          )}
        </div>
      )}
    </div>
  );
}
