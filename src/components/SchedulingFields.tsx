import { useState } from 'preact/hooks';
import { Button } from '@/components/ui/button';
import { ButtonGroup } from '@/components/ui/button-group';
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
      <ButtonGroup aria-label={msg.title} className="w-full">
        {SCHEDULING_MODES.map((value) => (
          <Button key={value} className="h-auto min-h-8 flex-1 whitespace-normal" variant={mode === value ? 'default' : 'outline'} aria-pressed={mode === value} onClick={() => onChange(value, block)}>
            {msg.modes[value]}
          </Button>
        ))}
      </ButtonGroup>
      <p class="text-xs text-fg-2">{msg.hints[mode]}</p>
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
