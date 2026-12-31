import { Field } from './Field';

interface Props {
  total: string;
  correct: string;
  onChange: (patch: { total?: string; correct?: string }) => void;
}

/** The questions answered during a session. Both are optional, together. */
export function QuestionFields({ total, correct, onChange }: Props) {
  return (
    <div>
      <div class="grid grid-cols-2 gap-3">
        <Field label="Exercícios feitos">
          <input class="field num w-full text-right" inputMode="numeric" autocomplete="off" value={total} onInput={(e) => onChange({ total: e.currentTarget.value })} />
        </Field>
        <Field label="Acertos">
          <input class="field num w-full text-right" inputMode="numeric" autocomplete="off" value={correct} onInput={(e) => onChange({ correct: e.currentTarget.value })} />
        </Field>
      </div>
      <p class="mt-1 text-xs text-fg-2">Opcional. Não repita o que já lançou no Controle de Questões: contaria duas vezes.</p>
    </div>
  );
}
