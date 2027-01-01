import type { ComponentChildren } from 'preact';
import { QUESTION_TYPES, type QuestionType } from '../db/types';
import { Field } from './Field';
import { SelectMenu } from './SelectMenu';
import { messages } from '../i18n/locale';
import en from '../locales/en-US/components/QuestionFields';
import pt from '../locales/pt-BR/components/QuestionFields';

const msg = messages(en, pt);

export const questionTypeLabels = () => msg.types;

interface Values {
  total: string;
  correct: string;
  /** Empty when not said. */
  type: QuestionType | '';
  onChange: (patch: { total?: string; correct?: string; type?: QuestionType | '' }) => void;
}

/** The two counts of the questions answered during a session: optional, together. */
export function QuestionCounts({ total, correct, onChange }: Omit<Values, 'type'>) {
  return (
    <>
      <Field label={msg.done}>
        <input class="field num w-full text-right" inputMode="numeric" autocomplete="off" value={total} onInput={(e) => onChange({ total: e.currentTarget.value })} />
      </Field>
      <Field label={msg.correct}>
        <input class="field num w-full text-right" inputMode="numeric" autocomplete="off" value={correct} onInput={(e) => onChange({ correct: e.currentTarget.value })} />
      </Field>
    </>
  );
}

export function QuestionTypeField({ total, correct, type, onChange }: Values) {
  return (
    <Field label={msg.type}>
      <SelectMenu
        value={type}
        disabled={!total.trim() && !correct.trim()}
        options={[{ value: '', label: '—' }, ...QUESTION_TYPES.map((t) => ({ value: t, label: msg.types[t] }))]}
        onChange={(value) => onChange({ type: value as QuestionType | '' })}
      />
    </Field>
  );
}

export function QuestionNote() {
  return <p class="mt-1 text-xs text-fg-2">{msg.note}</p>;
}

/** The counts and their type together. */
export function QuestionFields({ children, ...values }: Values & {
  /** The field that shares the type's row, so the form stays short. */
  children: ComponentChildren;
}) {
  return (
    <div>
      <div class="grid grid-cols-2 gap-3">
        <QuestionCounts {...values} />
        <QuestionTypeField {...values} />
        {children}
      </div>
      <QuestionNote />
    </div>
  );
}
