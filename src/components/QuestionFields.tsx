import { QUESTION_TYPES, type QuestionType } from '../db/types';
import { Field } from './Field';
import { SelectMenu } from './SelectMenu';
import { messages } from '../i18n/locale';

const msg = messages(
  {
    done: 'Exercícios feitos',
    correct: 'Acertos',
    type: 'Tipo de questão (opcional)',
    types: { multiple_choice: 'Múltipla escolha', right_wrong: 'Certo ou errado' } as Record<QuestionType, string>,
    note: 'Opcional. Não repita o que já lançou no Controle de Questões: contaria duas vezes.',
  },
  {
    done: 'Questions done',
    correct: 'Correct answers',
    type: 'Question type (optional)',
    types: { multiple_choice: 'Multiple choice', right_wrong: 'Right/wrong' } as Record<QuestionType, string>,
    note: 'Optional. Don’t repeat what you already recorded in the Question Tracker: it would count twice.',
  },
);

export const QUESTION_TYPE_LABELS = msg.types;

interface Props {
  total: string;
  correct: string;
  /** Empty when not said. */
  type: QuestionType | '';
  onChange: (patch: { total?: string; correct?: string; type?: QuestionType | '' }) => void;
}

/** The questions answered during a session: the two counts are optional, together, and so is their type. */
export function QuestionFields({ total, correct, type, onChange }: Props) {
  return (
    <div>
      <div class="grid grid-cols-2 gap-3">
        <Field label={msg.done}>
          <input class="field num w-full text-right" inputMode="numeric" autocomplete="off" value={total} onInput={(e) => onChange({ total: e.currentTarget.value })} />
        </Field>
        <Field label={msg.correct}>
          <input class="field num w-full text-right" inputMode="numeric" autocomplete="off" value={correct} onInput={(e) => onChange({ correct: e.currentTarget.value })} />
        </Field>
        <Field label={msg.type} class="col-span-2">
          <SelectMenu
            value={type}
            disabled={!total.trim() && !correct.trim()}
            options={[{ value: '', label: '—' }, ...QUESTION_TYPES.map((t) => ({ value: t, label: msg.types[t] }))]}
            onChange={(value) => onChange({ type: value as QuestionType | '' })}
          />
        </Field>
      </div>
      <p class="mt-1 text-xs text-fg-2">{msg.note}</p>
    </div>
  );
}
