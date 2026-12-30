import { Dialog } from '@base-ui/react/dialog';
import { useId, useState } from 'preact/hooks';
import {
  PRIORITIES,
  type ImportedTopic,
  type Priority,
  type QuestionTopic,
  type QuestionTopicInput,
  type Round,
} from '../db/types';
import { commitDate, formatDate, todayInSaoPaulo } from '../domain/date';
import { formatDecimal } from '../domain/format';
import type { ImportResult } from '../domain/importSheet';
import { commitOptionalInteger } from '../domain/parse';
import { AREAS, dueDates, PRIORITY_LABELS, ROUND_LABELS, summarize, targetFor } from '../domain/questions';
import { Field } from './Field';
import { Modal } from './Modal';

const BAD_DATE = 'Data inválida. Use DD/MM/AAAA.';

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
    area: topic?.area ?? '',
    studyDate: formatDate(topic?.rounds[0].date ?? null),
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
        const studyDate = commitDate(draft.studyDate);
        if (!draft.topic.trim()) return setError('Informe o assunto.');
        if (studyDate === undefined) return setError(BAD_DATE);
        onSave({
          topic: draft.topic.trim(),
          priority: (draft.priority || null) as Priority | null,
          area: draft.area.trim(),
          studyDate,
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
            {[...new Set([...areas, ...AREAS])].map((area) => (
              <option key={area} value={area} />
            ))}
          </datalist>
        </Field>
        <Field label="Data do estudo" class="col-span-2">
          <input class="field num w-full" placeholder="DD/MM/AAAA" {...bind('studyDate')} />
        </Field>
      </div>
      <p class="num mt-2 text-xs text-fg-2">Meta pela prioridade: {targetFor((draft.priority || null) as Priority | null)} questões.</p>
      <Footer error={error} submit={topic ? 'Salvar' : 'Adicionar'} />
    </form>
  );
}

/** The first pass without results, or the last review when all are done. */
const nextRound = (topic: QuestionTopic) => {
  const open = topic.rounds.findIndex((r) => r.total === null);
  return open < 0 ? topic.rounds.length - 1 : open;
};

function RoundFields({ topic, index, onSave }: { topic: QuestionTopic; index: number; onSave: (round: Round) => void }) {
  const round = topic.rounds[index];
  const scheduled = index > 0 ? dueDates(topic.rounds.map((r, i) => (i === index ? { ...r, date: null } : r)))[index] : null;
  // Statistics count questions on the pass's date, so a new result starts on today, as typed over in the spreadsheet.
  const [date, setDate] = useState(() =>
    formatDate(round.total !== null ? round.date : index === 0 ? (round.date ?? todayInSaoPaulo()) : todayInSaoPaulo()),
  );
  const [total, setTotal] = useState(String(round.total ?? ''));
  const [correct, setCorrect] = useState(String(round.correct ?? ''));
  const [error, setError] = useState('');

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const day = commitDate(date);
        const done = commitOptionalInteger(total, 0);
        const right = commitOptionalInteger(correct, 0);
        if (day === undefined) return setError(BAD_DATE);
        if (done === undefined || right === undefined) return setError('Use apenas números inteiros, a partir de zero.');
        if ((done === null) !== (right === null)) return setError('Preencha as questões e os acertos, ou deixe os dois vazios.');
        if (done !== null && right! > done) return setError('Os acertos não podem passar do total de questões.');
        onSave({ date: day, total: done, correct: right });
      }}
    >
      <div class="mt-3 grid grid-cols-2 gap-3">
        <Field label={index === 0 ? 'Data do estudo' : 'Data da revisão'} class="col-span-2">
          <input
            class="field num w-full"
            placeholder={scheduled ? `Automática: ${formatDate(scheduled)}` : 'DD/MM/AAAA'}
            value={date}
            onInput={(e) => setDate(e.currentTarget.value)}
          />
        </Field>
        <Field label="Questões feitas">
          <input class="field num w-full" inputMode="numeric" value={total} onInput={(e) => setTotal(e.currentTarget.value)} />
        </Field>
        <Field label="Acertos">
          <input class="field num w-full" inputMode="numeric" value={correct} onInput={(e) => setCorrect(e.currentTarget.value)} />
        </Field>
      </div>
      <Footer error={error} submit="Salvar" />
    </form>
  );
}

function ResultsForm({ topic, initial, onSave }: { topic: QuestionTopic; initial?: number; onSave: (index: number, round: Round) => void }) {
  const [index, setIndex] = useState(initial ?? nextRound(topic));
  return (
    <div class="mt-4">
      <Field label="Rodada">
        <select class="field w-full" value={index} onChange={(e) => setIndex(Number(e.currentTarget.value))}>
          {ROUND_LABELS.map((label, i) => (
            <option key={label} value={i}>
              {label}
              {topic.rounds[i].total !== null ? ' (feita)' : ''}
            </option>
          ))}
        </select>
      </Field>
      <RoundFields key={index} topic={topic} index={index} onSave={(round) => onSave(index, round)} />
    </div>
  );
}

export type QuestionDialog =
  | { kind: 'add' }
  | { kind: 'edit' | 'delete'; topic: QuestionTopic }
  | { kind: 'results'; topic: QuestionTopic; round?: number }
  | { kind: 'import'; result: ImportResult; replacing: number }
  | { kind: 'importError'; message: string };

export interface QuestionActions {
  onAdd: (input: QuestionTopicInput) => void;
  onUpdate: (id: number, patch: Partial<QuestionTopicInput>) => void;
  onSetRound: (id: number, index: number, round: Round) => void;
  onDelete: (id: number) => void;
  onImport: (topics: ImportedTopic[]) => void;
}

const TITLES = {
  add: 'Novo assunto',
  edit: 'Editar assunto',
  results: 'Registrar questões',
  delete: 'Excluir assunto?',
  import: 'Importar planilha?',
  importError: 'Não foi possível importar',
};

function describe(dialog: QuestionDialog) {
  switch (dialog.kind) {
    case 'delete':
      return `“${dialog.topic.topic}” e todo o seu histórico serão apagados.`;
    case 'results':
      return dialog.topic.topic;
    case 'importError':
      return dialog.message;
    case 'import': {
      const { topics, problems } = dialog.result;
      const { total } = summarize(
        topics.map((t, id) => ({ ...t, id })),
        '',
      );
      return [
        `${topics.length} assuntos e ${formatDecimal(total)} questões encontrados.`,
        dialog.replacing > 0 && `Eles substituem os ${dialog.replacing} assuntos que estão aqui.`,
        problems.length > 0 && `Sem os números, por estarem incompletos ou inconsistentes: ${problems.join('; ')}.`,
      ]
        .filter(Boolean)
        .join(' ');
    }
    default:
      return undefined;
  }
}

export function QuestionDialogs({ dialog, areas, onClose, ...actions }: QuestionActions & { dialog: QuestionDialog | null; areas: string[]; onClose: () => void }) {
  // Keeps the last content on screen while the dialog fades out.
  const [shown, setShown] = useState(dialog);
  if (dialog && dialog !== shown) setShown(dialog);
  if (!shown) return null;

  const done = (action: () => void) => {
    action();
    onClose();
  };
  const confirm = (label: string, style: string, action: () => void) => (
    <div class="mt-5 flex justify-end gap-2">
      <Dialog.Close className="btn">Cancelar</Dialog.Close>
      <button type="button" class={style} onClick={() => done(action)}>
        {label}
      </button>
    </div>
  );

  return (
    <Modal open={dialog !== null} onClose={onClose} title={TITLES[shown.kind]} description={describe(shown)}>
      {shown.kind === 'add' && <TopicForm topic={null} areas={areas} onSave={(input) => done(() => actions.onAdd(input))} />}
      {shown.kind === 'edit' && (
        <TopicForm topic={shown.topic} areas={areas} onSave={(input) => done(() => actions.onUpdate(shown.topic.id, input))} />
      )}
      {shown.kind === 'results' && (
        <ResultsForm
          topic={shown.topic}
          initial={shown.round}
          onSave={(index, round) => done(() => actions.onSetRound(shown.topic.id, index, round))}
        />
      )}
      {shown.kind === 'delete' && confirm('Excluir', 'btn border-danger! text-danger!', () => actions.onDelete(shown.topic.id))}
      {shown.kind === 'import' &&
        (shown.result.topics.length > 0
          ? confirm('Importar', 'btn-primary', () => actions.onImport(shown.result.topics))
          : null)}
    </Modal>
  );
}
