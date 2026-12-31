import { BookOpen, ListChecks, Plus, Trash2, X } from 'lucide-preact';
import { useEffect, useId, useRef, useState } from 'preact/hooks';
import type { QuestionTopic, QuestionTopicInput, Subject } from '../db/types';
import { isActive } from '../domain/calc';
import { normalize } from '../domain/catalog';
import { confirm } from '../state/confirm';
import { CommitInput } from './CommitInput';
import { EmptyState } from './EmptyState';
import { Field } from './Field';
import { SubjectMark } from './SubjectMark';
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

const countOf = (n: number) => (n === 1 ? '1 assunto' : `${n} assuntos`);

type TopicsProps = Pick<Props, 'onAddTopic' | 'onUpdateTopic' | 'onDeleteTopic'> & {
  subject: Subject;
  topics: QuestionTopic[];
};

function Topics({ subject, topics, onAddTopic, onUpdateTopic, onDeleteTopic }: TopicsProps) {
  const [draft, setDraft] = useState('');
  // Shown beside what was refused: a topic's row, or the new-topic field (null).
  const [error, setError] = useState<{ id: number | null; text: string } | null>(null);
  const errorId = useId();
  const list = useRef<HTMLUListElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const added = useRef(false);

  // The new topic goes to the end of the list, which may be out of sight.
  useEffect(() => {
    if (!added.current) return;
    added.current = false;
    list.current?.lastElementChild?.scrollIntoView({ block: 'nearest' });
  }, [topics.length]);

  /** Why `name` can't be a topic of this subject, if it can't. */
  const refusal = (name: string, id?: number) => {
    if (!name) return 'Informe o assunto.';
    const taken = topics.some((t) => t.id !== id && normalize(t.topic) === normalize(name));
    return taken ? `${subject.name} já tem o assunto “${name}”.` : '';
  };

  const remove = async (topic: QuestionTopic) => {
    const yes =
      !hasHistory(topic) ||
      (await confirm({
        title: 'Excluir assunto?',
        description: `“${topic.topic}” e todo o seu histórico serão apagados.`,
        confirmLabel: 'Excluir',
      }));
    if (!yes) return;
    // The focused button goes away with its row, so focus moves to a neighbour.
    const at = topics.findIndex((t) => t.id === topic.id);
    const next = topics[at + 1] ?? topics[at - 1];
    const target = next && list.current?.querySelector<HTMLElement>(`[data-remove="${next.id}"]`);
    (target ?? input.current)?.focus();
    setError(null);
    onDeleteTopic(topic.id);
  };

  const message = (id: number | null) =>
    error?.id === id && (
      <p id={errorId} class="px-3 pt-1 pb-1.5 text-xs break-words text-danger" role="alert">
        {error.text}
      </p>
    );

  return (
    <section aria-label={`Assuntos de ${subject.name}`} class="flex min-h-0 flex-1 flex-col">
      <header class="flex items-baseline justify-between gap-3 px-4 pt-4 pb-3 sm:px-6">
        <h3 class="min-w-0 text-base font-semibold break-words">
          <SubjectMark id={subject.id} class="mr-2" />
          {subject.name}
        </h3>
        <p class="num shrink-0 text-xs text-fg-3">{countOf(topics.length)}</p>
      </header>

      <div class="flex-1 px-4 pb-3 sm:px-6 md:min-h-0 md:overflow-y-auto">
        {topics.length === 0 ? (
          <div class="rounded-lg border border-dashed border-line-strong">
            <EmptyState icon={ListChecks} title="Nenhum assunto ainda">
              Cadastre os tópicos do edital desta matéria para acompanhar as questões de cada um.
            </EmptyState>
          </div>
        ) : (
          <ul ref={list} class="divide-y divide-line rounded-lg border border-line">
            {topics.map((topic) => (
              <li key={topic.id} class="scroll-mb-20 p-1">
                <div class="flex items-center gap-1">
                  <CommitInput
                    class="field min-w-0 flex-1 truncate border-transparent! bg-transparent! hover:border-line! focus:border-line-strong!"
                    aria-label={`Nome do assunto ${topic.topic}`}
                    aria-invalid={error?.id === topic.id}
                    aria-describedby={error?.id === topic.id ? errorId : undefined}
                    title={topic.topic}
                    value={topic.topic}
                    onCommit={(raw) => {
                      const name = raw.trim();
                      const why = refusal(name, topic.id);
                      setError(why ? { id: topic.id, text: why } : null);
                      if (!why && name !== topic.topic) onUpdateTopic(topic.id, { topic: name });
                    }}
                  />
                  <button
                    type="button"
                    class="btn w-8 shrink-0 border-transparent! px-0! hover:text-danger!"
                    data-remove={topic.id}
                    aria-label={`Remover assunto ${topic.topic}`}
                    title={`Remover assunto ${topic.topic}`}
                    onClick={() => void remove(topic)}
                  >
                    <Trash2 size={14} aria-hidden="true" />
                  </button>
                </div>
                {message(topic.id)}
              </li>
            ))}
          </ul>
        )}
      </div>

      <form
        class="sticky bottom-0 border-t border-line bg-panel px-4 py-3 sm:px-6 md:static"
        onSubmit={(e) => {
          e.preventDefault();
          const name = draft.trim();
          const why = refusal(name);
          setError(why ? { id: null, text: why } : null);
          input.current?.focus();
          if (why) return;
          added.current = true;
          onAddTopic({ topic: name, priority: null, subjectId: subject.id, studyDate: null });
          setDraft('');
        }}
      >
        <div class="flex gap-2">
          <input
            ref={input}
            type="text"
            class="field min-w-0 flex-1"
            aria-label={`Novo assunto de ${subject.name}`}
            aria-invalid={error?.id === null}
            aria-describedby={error?.id === null ? errorId : undefined}
            placeholder="Novo assunto"
            autocomplete="off"
            enterkeyhint="done"
            value={draft}
            onInput={(e) => {
              setDraft(e.currentTarget.value);
              if (error?.id === null) setError(null);
            }}
            onKeyDown={(e) => {
              if (e.key !== 'Escape' || !draft) return;
              // Clears what was typed only; keeps the dialog open.
              e.preventDefault();
              setDraft('');
              setError(null);
            }}
          />
          <button type="submit" class="btn-primary h-9! shrink-0 gap-1.5">
            <Plus size={14} aria-hidden="true" />
            Adicionar
          </button>
        </div>
        {message(null)}
      </form>
    </section>
  );
}

export function SettingsDialog({ titleId, subjects, questions, onClose, onAddSubject, ...actions }: Props) {
  const named = subjects.filter(isActive);
  const [chosen, setChosen] = useState<number | null>(named[0]?.id ?? null);
  // The name of a subject just added, which has no id until it is stored.
  const [adding, setAdding] = useState<string | null>(null);
  const selected =
    (adding !== null ? named.find((s) => normalize(s.name) === normalize(adding)) : undefined) ??
    named.find((s) => s.id === chosen) ??
    named[0];
  const current = useRef<HTMLButtonElement>(null);

  // A new subject lands at the end of the list, which may be out of sight.
  useEffect(() => current.current?.scrollIntoView({ block: 'nearest' }), [selected?.id]);

  const choose = (id: number) => {
    setAdding(null);
    setChosen(id);
  };
  const topicsOf = (id: number) => questions.filter((t) => t.subject_id === id);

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

      {/* Scrolls as one on a phone; from `md` up, each column scrolls on its own. */}
      <div class="flex min-h-0 flex-1 flex-col overflow-y-auto md:flex-row md:overflow-hidden" data-scroll>
        <div class="flex shrink-0 flex-col border-b border-line md:min-h-0 md:w-72 md:border-r md:border-b-0">
          <div class="space-y-3 p-4 md:p-3">
            <SubjectSearch
              taken={subjects.map((s) => s.name)}
              label="Adicionar matéria"
              placeholder="Adicionar matéria"
              onPick={(name) => {
                onAddSubject(name);
                // Stays put until the new one arrives.
                setChosen(selected?.id ?? null);
                setAdding(name);
              }}
            />
            {selected && (
              <Field label="Matéria" class="md:hidden">
                <select class="field w-full" value={selected.id} onChange={(e) => choose(Number(e.currentTarget.value))}>
                  {named.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({countOf(topicsOf(s.id).length)})
                    </option>
                  ))}
                </select>
              </Field>
            )}
          </div>
          {selected && (
            <nav class="hidden min-h-0 flex-1 overflow-y-auto px-3 pb-3 md:block" aria-label="Matérias">
              <ul class="space-y-0.5">
                {named.map((s) => {
                  const active = s.id === selected.id;
                  const count = topicsOf(s.id).length;
                  return (
                    <li key={s.id}>
                      <button
                        ref={active ? current : undefined}
                        type="button"
                        class={`flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left pointer-coarse:min-h-11 ${
                          active ? 'bg-surface font-medium text-fg' : 'text-fg-2 hover:bg-surface hover:text-fg'
                        }`}
                        aria-current={active || undefined}
                        aria-label={`${s.name}, ${countOf(count)}`}
                        title={s.name}
                        onClick={() => choose(s.id)}
                      >
                        <SubjectMark id={s.id} />
                        <span class="min-w-0 flex-1 truncate">{s.name}</span>
                        <span class="num text-[11px] text-fg-3" aria-hidden="true">
                          {count}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </nav>
          )}
        </div>

        <div class="flex min-w-0 flex-1 flex-col md:min-h-0">
          {selected ? (
            <Topics key={selected.id} subject={selected} topics={topicsOf(selected.id)} {...actions} />
          ) : (
            <div class="m-auto">
              <EmptyState icon={BookOpen} title="Nenhuma matéria ainda">
                Adicione uma matéria para cadastrar os assuntos dela.
              </EmptyState>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
