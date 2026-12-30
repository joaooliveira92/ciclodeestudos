import { useState } from 'preact/hooks';
import { MAX_ACCURACY_TARGET, MIN_ACCURACY_TARGET } from '../db/types';

interface Props {
  target: number;
  onSave: (percent: number) => void;
  onCancel: () => void;
}

export function AccuracyTargetForm({ target, onSave, onCancel }: Props) {
  const [text, setText] = useState(String(target));
  const [error, setError] = useState('');

  return (
    <form
      class="mt-4"
      onSubmit={(e) => {
        e.preventDefault();
        const percent = /^\d+$/.test(text.trim()) ? Number(text) : NaN;
        if (!(percent >= MIN_ACCURACY_TARGET && percent <= MAX_ACCURACY_TARGET)) {
          return setError(`Use um número inteiro de ${MIN_ACCURACY_TARGET} a ${MAX_ACCURACY_TARGET}.`);
        }
        onSave(percent);
      }}
    >
      <label class="flex items-center gap-2">
        <span class="sr-only">Meta de acerto em porcentagem</span>
        <input
          class="field num w-24 text-right"
          inputMode="numeric"
          autocomplete="off"
          value={text}
          onInput={(e) => {
            setText(e.currentTarget.value);
            setError('');
          }}
        />
        <span class="text-xs text-fg-3">% de acerto</span>
      </label>
      {error && (
        <p class="mt-3 text-xs text-danger" role="alert">
          {error}
        </p>
      )}
      <div class="mt-5 flex justify-end gap-2">
        <button type="button" class="btn" onClick={onCancel}>
          Cancelar
        </button>
        <button type="submit" class="btn-primary">
          Salvar
        </button>
      </div>
    </form>
  );
}
