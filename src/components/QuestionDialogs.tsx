import { Dialog } from '@base-ui/react/dialog';
import { useContext, useState } from 'preact/hooks';
import {
  PRIORITIES,
  type Priority,
  type QuestionTopic,
  type QuestionTopicInput,
  type Round,
  type Subject,
} from '../db/types';
import { todayInSaoPaulo } from '../domain/date';
import { checkRound, PRIORITY_LABELS, targetFor } from '../domain/questions';
import { AccuracyTarget } from '../state/target';
import { DatePicker } from './DatePicker';
import { Field } from './Field';
import { Modal } from './Modal';
import { SelectMenu } from './SelectMenu';
import { parseTarget, TARGET_RANGE } from './TargetInput';

const Footer = ({ error, submit }: { error: string; submit: string }) => (
  <>
    {error && (
      <p class="mt-3 text-xs text-danger" role="alert">
        {error}
      </p>
    )}
    <div class="mt-5 flex justify-end gap-2">
      <Dialog.Close className="btn">Cancelar</Dialog.Close>
      <button type="submit" class="btn-primary">
        {submit}
      </button>
    </div>
  </>
);

interface TopicFormProps {
  topic: QuestionTopic | null;
  /** The named subjects of the cycle. */
  subjects: Subject[];
  /** Preselected for a new topic. */
  subjectId?: number | null;
  gaps: number[];
  onSave: (input: QuestionTopicInput) => void;
}

function TopicForm({ topic, subjects, subjectId, gaps, onSave }: TopicFormProps) {
  const [draft, setDraft] = useState({
    topic: topic?.topic ?? '',
    priority: topic?.priority ?? '',
    target: String(topic?.accuracy_target ?? ''),
    subject: String((topic ? topic.subject_id : (subjectId ?? (subjects.length === 1 ? subjects[0].id : null))) ?? ''),
  });
  const [studyDate, setStudyDate] = useState(topic?.rounds[0].date ?? null);
  const [error, setError] = useState('');
  const general = useContext(AccuracyTarget);
  const inherited = subjects.find((s) => String(s.id) === draft.subject)?.accuracy_target ?? general;

  const bind = (key: keyof typeof draft) => ({
    value: draft[key],
    onInput: (e: { currentTarget: { value: string } }) => setDraft({ ...draft, [key]: e.currentTarget.value }),
  });
  const choose = (key: keyof typeof draft) => ({
    value: draft[key],
    onChange: (value: string) => setDraft({ ...draft, [key]: value }),
  });

  return (
    <form
      class="mt-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (!draft.topic.trim()) return setError('Informe o assunto.');
        // Only a topic that already lost its subject may stay without one.
        if (!draft.subject && !(topic && topic.subject_id === null)) return setError('Escolha a disciplina.');
        if (topic) {
          const checked = checkRound(topic.rounds, 0, { ...topic.rounds[0], date: studyDate }, todayInSaoPaulo(), gaps);
          if ('error' in checked) return setError(checked.error);
        }
        const accuracyTarget = parseTarget(draft.target);
        if (accuracyTarget === undefined) return setError(TARGET_RANGE);
        onSave({
          accuracyTarget,
          topic: draft.topic.trim(),
          priority: (draft.priority || null) as Priority | null,
          subjectId: draft.subject ? Number(draft.subject) : null,
          studyDate,
        });
      }}
    >
      <div class="grid grid-cols-2 gap-3">
        <Field label="Disciplina" class="col-span-2">
          <SelectMenu
            {...choose('subject')}
            options={[{ value: '', label: 'Escolha a disciplina' }, ...subjects.map((s) => ({ value: String(s.id), label: s.name }))]}
          />
        </Field>
        <Field label="Assunto" class="col-span-2">
          <input class="field w-full" autocomplete="off" {...bind('topic')} />
        </Field>
        <Field label="Prioridade">
          <SelectMenu
            {...choose('priority')}
            options={[{ value: '', label: '—' }, ...PRIORITIES.map((p) => ({ value: p, label: PRIORITY_LABELS[p] }))]}
          />
        </Field>
        <Field label="Data do estudo">
          <DatePicker label="Data do estudo" value={studyDate} onChange={setStudyDate} />
        </Field>
        <Field label="Meta de acerto (%)">
          <input class="field num w-full" inputMode="numeric" autocomplete="off" placeholder={String(inherited)} {...bind('target')} />
        </Field>
      </div>
      <p class="num mt-2 text-xs text-fg-2">Meta pela prioridade: {targetFor((draft.priority || null) as Priority | null)} questões.</p>
      <Footer error={error} submit={topic ? 'Salvar' : 'Adicionar'} />
    </form>
  );
}

export type QuestionDialog =
  | { kind: 'add' }
  | { kind: 'edit'; topic: QuestionTopic };

export interface QuestionActions {
  onAdd: (input: QuestionTopicInput) => void;
  onUpdate: (id: number, patch: Partial<QuestionTopicInput>) => void;
  onSetRound: (id: number, index: number, round: Round) => void;
  onDelete: (id: number) => void;
}

const TITLES = {
  add: 'Novo assunto',
  edit: 'Editar assunto',
};

type DialogsProps = QuestionActions & {
  dialog: QuestionDialog | null;
  subjects: Subject[];
  subjectId: number | null;
  gaps: number[];
  onClose: () => void;
};

export function QuestionDialogs({ dialog, subjects, subjectId, gaps, onClose, ...actions }: DialogsProps) {
  // Keeps the last content on screen while the dialog fades out.
  const [shown, setShown] = useState(dialog);
  if (dialog && dialog !== shown) setShown(dialog);
  if (!shown) return null;

  const done = (action: () => void) => {
    action();
    onClose();
  };
  return (
    <Modal open={dialog !== null} onClose={onClose} title={TITLES[shown.kind]}>
      {shown.kind === 'add' && (
        <TopicForm gaps={gaps} topic={null} subjects={subjects} subjectId={subjectId} onSave={(input) => done(() => actions.onAdd(input))} />
      )}
      {shown.kind === 'edit' && (
        <TopicForm gaps={gaps} topic={shown.topic} subjects={subjects} onSave={(input) => done(() => actions.onUpdate(shown.topic.id, input))} />
      )}
    </Modal>
  );
}
