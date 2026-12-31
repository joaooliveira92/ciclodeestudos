import { Field } from './Field';
import { messages } from '../i18n/locale';

const msg = messages(
  {
    done: 'Exercícios feitos',
    correct: 'Acertos',
    note: 'Opcional. Não repita o que já lançou no Controle de Questões: contaria duas vezes.',
  },
  {
    done: 'Questions done',
    correct: 'Correct answers',
    note: 'Optional. Don’t repeat what you already recorded in the Question Tracker: it would count twice.',
  },
);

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
        <Field label={msg.done}>
          <input class="field num w-full text-right" inputMode="numeric" autocomplete="off" value={total} onInput={(e) => onChange({ total: e.currentTarget.value })} />
        </Field>
        <Field label={msg.correct}>
          <input class="field num w-full text-right" inputMode="numeric" autocomplete="off" value={correct} onInput={(e) => onChange({ correct: e.currentTarget.value })} />
        </Field>
      </div>
      <p class="mt-1 text-xs text-fg-2">{msg.note}</p>
    </div>
  );
}
