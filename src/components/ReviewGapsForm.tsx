import { Plus, Trash2 } from 'lucide-preact';
import { useRef, useState } from 'preact/hooks';
import { MAX_REVIEW_GAP, MAX_REVIEWS } from '../db/types';
import { commitGap } from '../domain/parse';
import { ROUND_LABELS } from '../domain/questions';

interface Props {
  gaps: number[];
  onSave: (gaps: number[]) => void;
  onCancel: () => void;
}

export function ReviewGapsForm({ gaps, onSave, onCancel }: Props) {
  // Keyed, so removing a row doesn't hand its input to the next one.
  const nextKey = useRef(gaps.length);
  const [rows, setRows] = useState(() => gaps.map((gap, key) => ({ key, text: String(gap) })));
  const [error, setError] = useState('');
  const days = rows.map((row) => commitGap(row.text));
  const valid = days.every((d) => d !== undefined);
  let sum = 0;
  const fromStudy = valid ? days.map((d) => (sum += d!)) : [];

  return (
    <form
      class="mt-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (!valid) return setError(`Use números inteiros de dias, de 1 a ${MAX_REVIEW_GAP}.`);
        onSave(days as number[]);
      }}
    >
      <ul class="space-y-2">
        {rows.map((row, i) => (
          <li key={row.key} class="flex items-center gap-2">
            <span class="w-8 text-xs text-fg-2">{ROUND_LABELS[i + 1]}</span>
            <input
              class="field num min-w-0 flex-1 text-right"
              inputMode="numeric"
              autocomplete="off"
              aria-label={`Dias até ${ROUND_LABELS[i + 1]}`}
              value={row.text}
              onInput={(e) => {
                const text = e.currentTarget.value;
                setRows(rows.map((r) => (r.key === row.key ? { ...r, text } : r)));
                setError('');
              }}
            />
            <span class="text-xs text-fg-3">dias</span>
            <button
              type="button"
              class="btn w-8 px-0!"
              aria-label={`Remover ${ROUND_LABELS[i + 1]}`}
              title={`Remover ${ROUND_LABELS[i + 1]}`}
              disabled={rows.length === 1}
              onClick={() => setRows(rows.filter((r) => r.key !== row.key))}
            >
              <Trash2 size={14} aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>
      <button
        type="button"
        class="btn mt-2"
        disabled={rows.length >= MAX_REVIEWS}
        onClick={() => setRows([...rows, { key: nextKey.current++, text: '' }])}
      >
        <Plus size={14} aria-hidden="true" />
        Adicionar revisão
      </button>
      {valid && <p class="num mt-3 text-xs text-fg-2">Dias contados do estudo: {fromStudy.join(', ')}.</p>}
      <p class="mt-1 text-xs text-fg-2">
        As revisões pendentes mudam de data. Resultados já registrados e datas escolhidas à mão continuam.
      </p>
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
