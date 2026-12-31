import { useState } from 'preact/hooks';
import { MAX_ACCURACY_TARGET, MIN_ACCURACY_TARGET } from '../db/types';
import { common } from '../i18n/common';
import { messages } from '../i18n/locale';

const msg = messages(
  {
    range: (min: number, max: number) => `Use um número inteiro de ${min} a ${max}.`,
    label: 'Meta de acerto em porcentagem',
    unit: '% de acerto',
  },
  {
    range: (min: number, max: number) => `Use a whole number from ${min} to ${max}.`,
    label: 'Accuracy target in percent',
    unit: '% correct',
  },
);

interface Props {
  target: number;
  onSave: (percent: number) => void;
}

export function AccuracyTargetForm({ target, onSave }: Props) {
  const [text, setText] = useState(String(target));
  const [error, setError] = useState('');

  return (
    <form
      class="mt-4"
      onSubmit={(e) => {
        e.preventDefault();
        const percent = /^\d+$/.test(text.trim()) ? Number(text) : NaN;
        if (!(percent >= MIN_ACCURACY_TARGET && percent <= MAX_ACCURACY_TARGET)) {
          return setError(msg.range(MIN_ACCURACY_TARGET, MAX_ACCURACY_TARGET));
        }
        onSave(percent);
      }}
    >
      <label class="flex items-center gap-2">
        <span class="sr-only">{msg.label}</span>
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
        <span class="text-xs text-fg-3">{msg.unit}</span>
      </label>
      {error && (
        <p class="mt-3 text-xs text-danger" role="alert">
          {error}
        </p>
      )}
      <div class="mt-5 flex justify-end gap-2">
        <button type="submit" class="btn-primary">
          {common.save}
        </button>
      </div>
    </form>
  );
}
