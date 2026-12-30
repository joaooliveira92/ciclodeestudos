import { Dialog } from '@base-ui/react/dialog';
import { useId, useState } from 'preact/hooks';
import { PRIORITIES, type Priority, type QuestionTopic, type QuestionTopicInput } from '../db/types';
import { commitCounter, commitOptionalInteger } from '../domain/parse';
import { PRIORITY_LABELS } from '../domain/questions';
import { Field } from './Field';
import { Modal } from './Modal';

const TOO_MANY = 'Os acertos não podem passar do total de questões.';
const NOT_A_NUMBER = 'Use apenas números inteiros, a partir de zero.';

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

function TopicForm({ topic, areas, onSave }: { topic: QuestionTopic | null; areas: string[]; onSave: (input: QuestionTopicInput) => void }) {
  const areaList = useId();
  const [draft, setDraft] = useState({
    topic: topic?.topic ?? '',
    priority: topic?.priority ?? '',
    target: String(topic?.target ?? ''),
    area: topic?.area ?? '',
    total: String(topic?.questions_total ?? ''),
    correct: String(topic?.questions_correct ?? ''),
  });
  const [error, setError] = useState('');

  const bind = (key: keyof typeof draft) => ({
    value: draft[key],
    onInput: (e: { currentTarget: { value: string } }) => setDraft({ ...draft, [key]: e.currentTarget.value }),
  });

  return (
    <form
      class="mt-4"
      onSubmit={(e) => {
        e.preventDefault();
        const target = commitOptionalInteger(draft.target, 0);
        const total = commitCounter(draft.total);
        const correct = commitCounter(draft.correct);
        if (!draft.topic.trim()) return setError('Informe o assunto.');
        if (target === undefined || total === undefined || correct === undefined) return setError(NOT_A_NUMBER);
        if (correct > total) return setError(TOO_MANY);
        onSave({
          topic: draft.topic.trim(),
          priority: (draft.priority || null) as Priority | null,
          target,
          area: draft.area.trim(),
          questions_total: total,
          questions_correct: correct,
        });
      }}
    >
      <div class="grid grid-cols-2 gap-3">
        <Field label="Assunto" class="col-span-2">
          <input class="field w-full" autocomplete="off" {...bind('topic')} />
        </Field>
        <Field label="Prioridade">
          <select class="field w-full" {...bind('priority')}>
            <option value="">—</option>
            {PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {PRIORITY_LABELS[p]}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Área">
          <input class="field w-full" autocomplete="off" placeholder="Ex.: GT" list={areaList} {...bind('area')} />
          <datalist id={areaList}>
            {areas.map((area) => (
              <option key={area} value={area} />
            ))}
          </datalist>
        </Field>
        <Field label="Meta" class="col-span-2">
          <input class="field num w-full" inputMode="numeric" {...bind('target')} />
        </Field>
        <Field label="Total de questões">
          <input class="field num w-full" inputMode="numeric" placeholder="0" {...bind('total')} />
        </Field>
        <Field label="Acertos">
          <input class="field num w-full" inputMode="numeric" placeholder="0" {...bind('correct')} />
        </Field>
      </div>
      <Footer error={error} submit={topic ? 'Salvar' : 'Adicionar'} />
    </form>
  );
}

function ResultsForm({ onSave }: { onSave: (total: number, correct: number) => void }) {
  const [total, setTotal] = useState('');
  const [correct, setCorrect] = useState('');
  const [error, setError] = useState('');

  return (
    <form
      class="mt-4"
      onSubmit={(e) => {
        e.preventDefault();
        const done = commitCounter(total);
        const right = commitCounter(correct);
        if (done === undefined || right === undefined) return setError(NOT_A_NUMBER);
        if (done === 0) return setError('Informe quantas questões você fez.');
        if (right > done) return setError(TOO_MANY);
        onSave(done, right);
      }}
    >
      <div class="grid grid-cols-2 gap-3">
        <Field label="Questões feitas">
          <input class="field num w-full" inputMode="numeric" value={total} onInput={(e) => setTotal(e.currentTarget.value)} />
        </Field>
        <Field label="Acertos nesta sessão">
          <input class="field num w-full" inputMode="numeric" value={correct} onInput={(e) => setCorrect(e.currentTarget.value)} />
        </Field>
      </div>
      <Footer error={error} submit="Somar ao assunto" />
    </form>
  );
}

export type QuestionDialog =
  | { kind: 'add' }
  | { kind: 'edit' | 'results' | 'delete'; topic: QuestionTopic };

export interface QuestionActions {
  onAdd: (input: QuestionTopicInput) => void;
  onUpdate: (id: number, patch: Partial<QuestionTopicInput>) => void;
  onAddResults: (id: number, total: number, correct: number) => void;
  onDelete: (id: number) => void;
}

const TITLES = { add: 'Novo assunto', edit: 'Editar assunto', results: 'Registrar questões', delete: 'Excluir assunto?' };

export function QuestionDialogs({ dialog, areas, onClose, ...actions }: QuestionActions & { dialog: QuestionDialog | null; areas: string[]; onClose: () => void }) {
  // Keeps the last content on screen while the dialog fades out.
  const [shown, setShown] = useState(dialog);
  if (dialog && dialog !== shown) setShown(dialog);
  if (!shown) return null;
  const topic = shown.kind === 'add' ? null : shown.topic;

  const done = (action: () => void) => {
    action();
    onClose();
  };

  return (
    <Modal
      open={dialog !== null}
      onClose={onClose}
      title={TITLES[shown.kind]}
      description={
        shown.kind === 'delete'
          ? `“${shown.topic.topic}” e suas ${shown.topic.questions_total} questões registradas serão apagados.`
          : shown.kind === 'results'
            ? shown.topic.topic
            : undefined
      }
    >
      {shown.kind === 'results' ? (
        <ResultsForm onSave={(total, correct) => done(() => actions.onAddResults(shown.topic.id, total, correct))} />
      ) : shown.kind === 'delete' ? (
        <div class="mt-5 flex justify-end gap-2">
          <Dialog.Close className="btn">Cancelar</Dialog.Close>
          <button type="button" class="btn border-danger! text-danger!" onClick={() => done(() => actions.onDelete(shown.topic.id))}>
            Excluir
          </button>
        </div>
      ) : (
        <TopicForm
          topic={topic}
          areas={areas}
          onSave={(input) => done(() => (topic ? actions.onUpdate(topic.id, input) : actions.onAdd(input)))}
        />
      )}
    </Modal>
  );
}
