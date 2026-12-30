import { Plus, Trash2, X } from 'lucide-preact';
import { useState } from 'preact/hooks';
import type { QuestionTopic, QuestionTopicInput, Subject } from '../db/types';
import { isActive } from '../domain/calc';
import { normalize } from '../domain/catalog';
import { confirm } from '../state/confirm';
import { CommitInput } from './CommitInput';
import { Field } from './Field';
import { SubjectSearch } from './SubjectSearch';

export interface SettingsActions {
  onAddSubject: (name: string) => void;
  onAddTopic: (input: QuestionTopicInput) => void;
  onUpdateTopic: (id: number, patch: Partial<QuestionTopicInput>) => void;
  onDeleteTopic: (id: number) => void;
}

interface Props extends SettingsActions {
  titleId: string;
  subjects: Subject[];
  questions: QuestionTopic[];
  onClose: () => void;
}

/** Whether deleting the topic would lose a study date or results. */
const hasHistory = (topic: QuestionTopic) => topic.rounds.some((r) => r.date !== null || r.total !== null);

type TopicsProps = Pick<Props, 'onAddTopic' | 'onUpdateTopic' | 'onDeleteTopic'> & {
  subject: Subject;
  topics: QuestionTopic[];
};

function Topics({ subject, topics, onAddTopic, onUpdateTopic, onDeleteTopic }: TopicsProps) {
  const [draft, setDraft] = useState('');
  const [error, setError] = useState('');

  /** Why `name` can't be a topic of this subject, if it can't. */
  const refusal = (name: string, id?: number) => {
    if (!name) return 'Informe o assunto.';
    const taken = topics.some((t) => t.id !== id && normalize(t.topic) === normalize(name));
    return taken ? `${subject.name} já tem o assunto “${name}”.` : '';
  };

  return (
    <section aria-label={`Assuntos de ${subject.name}`} class="space-y-3">
      {topics.length === 0 ? (
        <p class="text-fg-3">Nenhum assunto nesta matéria ainda.</p>
      ) : (
        <ul class="space-y-2">
          {topics.map((topic) => (
            <li key={topic.id} class="flex items-center gap-2">
              <CommitInput
                class="field min-w-0 flex-1"
                aria-label={`Nome do assunto ${topic.topic}`}
                value={topic.topic}
                onCommit={(raw) => {
                  const name = raw.trim();
                  const why = refusal(name, topic.id);
                  setError(why);
                  if (!why && name !== topic.topic) onUpdateTopic(topic.id, { topic: name });
                }}
              />
              <button
                type="button"
                class="btn w-8 px-0!"
                aria-label={`Remover assunto ${topic.topic}`}
                title={`Remover assunto ${topic.topic}`}
                onClick={async () => {
                  const yes =
                    !hasHistory(topic) ||
                    (await confirm({
                      title: 'Excluir assunto?',
                      description: `“${topic.topic}” e todo o seu histórico serão apagados.`,
                      confirmLabel: 'Excluir',
                    }));
                  if (yes) onDeleteTopic(topic.id);
                }}
              >
                <Trash2 size={14} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <form
        class="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          const name = draft.trim();
          const why = refusal(name);
          setError(why);
          if (why) return;
          onAddTopic({ topic: name, priority: null, subjectId: subject.id, studyDate: null });
          setDraft('');
        }}
      >
        <input
          type="text"
          class="field min-w-0 flex-1"
          aria-label={`Novo assunto de ${subject.name}`}
          placeholder="Novo assunto"
          autocomplete="off"
          value={draft}
          onInput={(e) => setDraft(e.currentTarget.value)}
        />
        <button type="submit" class="btn h-9!">
          <Plus size={14} aria-hidden="true" />
          Adicionar
        </button>
      </form>
      {error && (
        <p class="text-xs text-danger" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}

export function SettingsDialog({ titleId, subjects, questions, onClose, onAddSubject, ...actions }: Props) {
  const named = subjects.filter(isActive);
  // An id once chosen; a name while a new subject is being stored and has no id yet.
  const [choice, setChoice] = useState<number | string | null>(named[0]?.id ?? null);
  const selected = named.find((s) => (typeof choice === 'string' ? normalize(s.name) === normalize(choice) : s.id === choice));

  return (
    <>
      <header class="flex items-start justify-between gap-3 border-b border-line px-4 py-4 sm:px-6">
        <div>
          <h2 id={titleId} class="text-lg font-semibold">
            Matérias e assuntos
          </h2>
          <p class="mt-0.5 text-xs text-fg-2">
            As matérias entram no ciclo de estudos, e os assuntos no Controle de Questões.
          </p>
        </div>
        <button type="button" class="btn w-8 shrink-0 px-0!" onClick={onClose} aria-label="Fechar" title="Fechar">
          <X size={14} aria-hidden="true" />
        </button>
      </header>

      <div class="min-h-0 flex-1 overflow-y-auto p-4 sm:p-6" data-scroll>
        <div class="mx-auto max-w-2xl space-y-5">
          <SubjectSearch
            taken={subjects.map((s) => s.name)}
            label="Adicionar matéria"
            placeholder="Adicionar matéria: busque ou digite um nome"
            onPick={(name) => {
              onAddSubject(name);
              setChoice(name);
            }}
          />
          {named.length === 0 ? (
            <p class="text-fg-3">Nenhuma matéria ainda. Adicione uma para cadastrar os assuntos.</p>
          ) : (
            <>
              <Field label="Matéria">
                <select class="field w-full" value={selected?.id ?? ''} onChange={(e) => setChoice(Number(e.currentTarget.value))}>
                  {named.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </Field>
              {selected && (
                <Topics
                  key={selected.id}
                  subject={selected}
                  topics={questions.filter((t) => t.subject_id === selected.id)}
                  {...actions}
                />
              )}
            </>
          )}
        </div>
      </div>
    </>
  );
}
