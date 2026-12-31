import { useId, useState } from 'preact/hooks';
import { MAX_ACCURACY_TARGET, MIN_ACCURACY_TARGET } from '../db/types';
import { commitOptionalInteger } from '../domain/parse';
import { CommitInput } from './CommitInput';

export const TARGET_RANGE = `Use um número inteiro de ${MIN_ACCURACY_TARGET} a ${MAX_ACCURACY_TARGET}, ou deixe em branco.`;

/** The typed target: null for an empty field, undefined for one that can't be used. */
export function parseTarget(raw: string): number | null | undefined {
  const value = commitOptionalInteger(raw, MIN_ACCURACY_TARGET);
  return value === undefined || (value !== null && value > MAX_ACCURACY_TARGET) ? undefined : value;
}

interface Props {
  label: string;
  value: number | null;
  /** What applies while the field is empty. */
  inherited: number;
  onSave: (value: number | null) => void;
}

/** A subject's or a topic's own accuracy target, saved on leaving the field. */
export function TargetInput({ label, value, inherited, onSave }: Props) {
  const [refused, setRefused] = useState(false);
  const errorId = useId();
  return (
    <div class="shrink-0">
      <label class="flex items-center gap-1 text-xs text-fg-3" title="Meta de acerto. Em branco, vale a do nível acima.">
        <CommitInput
          class="field num w-14 text-right"
          inputMode="numeric"
          aria-label={label}
          aria-invalid={refused}
          aria-describedby={refused ? errorId : undefined}
          placeholder={String(inherited)}
          value={String(value ?? '')}
          onCommit={(raw) => {
            const next = parseTarget(raw);
            setRefused(next === undefined);
            if (next !== undefined && next !== value) onSave(next);
          }}
        />
        %
      </label>
      {refused && (
        <p id={errorId} class="mt-1 w-32 text-xs text-danger" role="alert">
          {TARGET_RANGE}
        </p>
      )}
    </div>
  );
}
