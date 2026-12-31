import { BookOpen, ListChecks, Plus, Trash2 } from 'lucide-preact';
import { useContext, useEffect, useId, useRef, useState } from 'preact/hooks';
import type { QuestionTopic, QuestionTopicInput, Subject, SubjectPatch } from '../db/types';
import { isActive } from '../domain/calc';
import { normalize } from '../domain/catalog';
import { suggestedTopics } from '../domain/topics';
import { confirm } from '../state/confirm';
import { AccuracyTarget } from '../state/target';
import { CommitInput } from './CommitInput';
import { EmptyState } from './EmptyState';
import { Field } from './Field';
import { SelectMenu } from './SelectMenu';
import { SubjectMark } from './SubjectMark';
import { SubjectSearch } from './SubjectSearch';
import { TargetInput } from './TargetInput';
import { common } from '../i18n/common';
import { messages } from '../i18n/locale';

const msg = messages(
  {
    count: (n: number) => (n === 1 ? '1 assunto' : `${n} assuntos`),
    deleteQuestion: 'Excluir assunto?',
    deleteWarning: (name: string) => `“${name}” e todo o seu histórico serão apagados.`,
    topicsOf: (name: string) => `Assuntos de ${name}`,
    subjectTarget: 'Meta de acerto da disciplina',
    targetOf: (name: string) => `Meta de acerto de ${name}`,
    emptyTitle: 'Nenhum assunto ainda',
    emptyText: 'Cadastre os tópicos do edital desta disciplina para acompanhar as questões de cada um.',
    topicName: (name: string) => `Nome do assunto ${name}`,
    topicTarget: (name: string) => `Meta de acerto do assunto ${name}`,
    removeTopic: (name: string) => `Remover assunto ${name}`,
    suggestions: 'Sugestões de assuntos',
    suggestionsHint: 'Tópicos comuns em editais. Confira com o edital da sua prova.',
    addSuggestion: (name: string) => `Adicionar o assunto ${name}`,
    addAll: 'Adicionar todos',
    newTopicOf: (name: string) => `Novo assunto de ${name}`,
    newTopic: 'Novo assunto',
    addSubject: 'Adicionar disciplina',
    subjects: 'Disciplinas',
    noneTitle: 'Nenhuma disciplina ainda',
    noneText: 'Adicione uma disciplina para cadastrar os assuntos dela.',
  },
  {
    count: (n: number) => (n === 1 ? '1 topic' : `${n} topics`),
    deleteQuestion: 'Delete topic?',
    deleteWarning: (name: string) => `“${name}” and all its history will be erased.`,
    topicsOf: (name: string) => `Topics of ${name}`,
    subjectTarget: 'Subject accuracy target',
    targetOf: (name: string) => `Accuracy target of ${name}`,
    emptyTitle: 'No topics yet',
    emptyText: 'Add this subject’s topics from the exam notice to track the questions of each one.',
    topicName: (name: string) => `Name of topic ${name}`,
    topicTarget: (name: string) => `Accuracy target of topic ${name}`,
    removeTopic: (name: string) => `Remove topic ${name}`,
    suggestions: 'Suggested topics',
    suggestionsHint: 'Topics common in exam notices. Check them against your exam’s notice.',
    addSuggestion: (name: string) => `Add the topic ${name}`,
    addAll: 'Add all',
    newTopicOf: (name: string) => `New topic of ${name}`,
    newTopic: 'New topic',
    addSubject: 'Add subject',
    subjects: 'Subjects',
    noneTitle: 'No subjects yet',
    noneText: 'Add a subject to register its topics.',
  },
);

export interface SettingsActions {
  onAddSubject: (name: string) => void;
  onUpdateSubject: (id: number, patch: SubjectPatch) => void;
  onAddTopic: (input: QuestionTopicInput) => void;
  onUpdateTopic: (id: number, patch: Partial<QuestionTopicInput>) => void;
  onDeleteTopic: (id: number) => void;
}

interface Props extends SettingsActions {
  subjects: Subject[];
  questions: QuestionTopic[];
}

/** Whether deleting the topic would lose a study date or results. */
const hasHistory = (topic: QuestionTopic) => topic.rounds.some((r) => r.date !== null || r.total !== null);

const countOf = (n: number) => msg.count(n);

type TopicsProps = Pick<Props, 'onUpdateSubject' | 'onAddTopic' | 'onUpdateTopic' | 'onDeleteTopic'> & {
  subject: Subject;
  topics: QuestionTopic[];
};

function Topics({ subject, topics, onUpdateSubject, onAddTopic, onUpdateTopic, onDeleteTopic }: TopicsProps) {
  const [draft, setDraft] = useState('');
  const target = useContext(AccuracyTarget);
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
    if (!name) return common.enterTopic;
    const taken = topics.some((t) => t.id !== id && normalize(t.topic) === normalize(name));
    return taken ? common.topicTaken(subject.name, name) : '';
  };

  const remove = async (topic: QuestionTopic) => {
    const yes =
      !hasHistory(topic) ||
      (await confirm({
        title: msg.deleteQuestion,
        description: msg.deleteWarning(topic.topic),
        confirmLabel: common.delete,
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

  const suggestions = suggestedTopics(subject.name).filter((name) => !topics.some((t) => normalize(t.topic) === normalize(name)));
  const add = (name: string) => onAddTopic({ topic: name, priority: null, subjectId: subject.id, studyDate: null });

  const message = (id: number | null) =>
    error?.id === id && (
      <p id={errorId} class="px-3 pt-1 pb-1.5 text-xs break-words text-danger" role="alert">
        {error.text}
      </p>
    );

  return (
    <section aria-label={msg.topicsOf(subject.name)} class="flex min-h-0 flex-1 flex-col">
      <header class="flex items-baseline justify-between gap-3 px-4 pt-4 pb-3 sm:px-6">
        <h4 class="min-w-0 text-base font-semibold break-words">
          <SubjectMark id={subject.id} class="mr-2" />
          {subject.name}
        </h4>
        <p class="num shrink-0 text-xs text-fg-3">{countOf(topics.length)}</p>
      </header>
      <div class="flex items-start justify-between gap-3 px-4 pb-3 sm:px-6">
        <span class="pt-1.5 text-xs text-fg-2">{msg.subjectTarget}</span>
        <TargetInput
          label={msg.targetOf(subject.name)}
          value={subject.accuracy_target}
          inherited={target}
          onSave={(accuracy_target) => onUpdateSubject(subject.id, { accuracy_target })}
        />
      </div>

      <div class="flex-1 px-4 pb-3 sm:px-6 lg:min-h-0 lg:overflow-y-auto">
        {topics.length === 0 ? (
          <div class="rounded-lg border border-dashed border-line-strong">
            <EmptyState icon={ListChecks} title={msg.emptyTitle}>
              {msg.emptyText}
            </EmptyState>
          </div>
        ) : (
          <ul ref={list} class="divide-y divide-line rounded-lg border border-line">
            {topics.map((topic) => (
              <li key={topic.id} class="scroll-mb-20 p-1">
                <div class="flex items-center gap-1">
                  <CommitInput
                    class="field min-w-0 flex-1 truncate border-transparent! bg-transparent! hover:border-line! focus:border-line-strong!"
                    aria-label={msg.topicName(topic.topic)}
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
                  <TargetInput
                    label={msg.topicTarget(topic.topic)}
                    value={topic.accuracy_target}
                    inherited={subject.accuracy_target ?? target}
                    onSave={(accuracyTarget) => onUpdateTopic(topic.id, { accuracyTarget })}
                  />
                  <button
                    type="button"
                    class="btn w-8 shrink-0 border-transparent! px-0! hover:text-danger!"
                    data-remove={topic.id}
                    aria-label={msg.removeTopic(topic.topic)}
                    title={msg.removeTopic(topic.topic)}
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
        {suggestions.length > 0 && (
          <details class="mt-3">
            <summary class="cursor-pointer py-1 text-[13px] text-fg-2 hover:text-fg pointer-coarse:min-h-11">
              {msg.suggestions} <span class="num text-fg-3">({suggestions.length})</span>
            </summary>
            <p class="mt-1 text-xs text-fg-3">{msg.suggestionsHint}</p>
            <ul class="mt-2 flex flex-wrap gap-1.5">
              {suggestions.map((name) => (
                <li key={name} class="min-w-0">
                  <button type="button" class="btn h-auto! min-h-8 gap-1 py-1 text-left whitespace-normal!" aria-label={msg.addSuggestion(name)} onClick={() => add(name)}>
                    <Plus size={12} class="shrink-0" aria-hidden="true" />
                    {name}
                  </button>
                </li>
              ))}
            </ul>
            <button type="button" class="mt-2 text-xs text-fg underline pointer-coarse:min-h-11" onClick={() => suggestions.forEach(add)}>
              {msg.addAll}
            </button>
          </details>
        )}
      </div>

      <form
        class="sticky bottom-0 border-t border-line bg-panel px-4 py-3 sm:px-6 lg:static"
        onSubmit={(e) => {
          e.preventDefault();
          const name = draft.trim();
          const why = refusal(name);
          setError(why ? { id: null, text: why } : null);
          input.current?.focus();
          if (why) return;
          added.current = true;
          add(name);
          setDraft('');
        }}
      >
        <div class="flex gap-2">
          <input
            ref={input}
            type="text"
            class="field min-w-0 flex-1"
            aria-label={msg.newTopicOf(subject.name)}
            aria-invalid={error?.id === null}
            aria-describedby={error?.id === null ? errorId : undefined}
            placeholder={msg.newTopic}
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
            {common.add}
          </button>
        </div>
        {message(null)}
      </form>
    </section>
  );
}

export function SubjectSettings({ subjects, questions, onAddSubject, ...actions }: Props) {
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
      {/* Scrolls as one on a phone; from `lg` up, each column scrolls on its own. */}
      <div class="flex min-h-0 flex-1 flex-col overflow-y-auto lg:flex-row lg:overflow-hidden" data-scroll>
        <div class="flex shrink-0 flex-col border-b border-line lg:min-h-0 lg:w-72 lg:border-r lg:border-b-0">
          <div class="space-y-3 p-4 lg:p-3">
            <SubjectSearch
              taken={subjects.map((s) => s.name)}
              label={msg.addSubject}
              placeholder={msg.addSubject}
              onPick={(name) => {
                onAddSubject(name);
                // Stays put until the new one arrives.
                setChosen(selected?.id ?? null);
                setAdding(name);
              }}
            />
            {selected && (
              <Field label={common.subject} class="lg:hidden">
                <SelectMenu
                  value={String(selected.id)}
                  options={named.map((s) => ({ value: String(s.id), label: `${s.name} (${countOf(topicsOf(s.id).length)})` }))}
                  onChange={(value) => choose(Number(value))}
                />
              </Field>
            )}
          </div>
          {selected && (
            <nav class="hidden min-h-0 flex-1 overflow-y-auto px-3 pb-3 lg:block" aria-label={msg.subjects}>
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

        <div class="flex min-w-0 flex-1 flex-col lg:min-h-0">
          {selected ? (
            <Topics key={selected.id} subject={selected} topics={topicsOf(selected.id)} {...actions} />
          ) : (
            <div class="m-auto">
              <EmptyState icon={BookOpen} title={msg.noneTitle}>
                {msg.noneText}
              </EmptyState>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
