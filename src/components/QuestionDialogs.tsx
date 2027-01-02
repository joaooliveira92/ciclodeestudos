import { Dialog } from '@base-ui/react/dialog';
import { useContext, useId, useState } from 'preact/hooks';
import {
  PRIORITIES,
  type Priority,
  type QuestionTopic,
  type QuestionTopicInput,
  type Round,
  type Subject,
} from '../db/types';
import { todayInSaoPaulo } from '../domain/date';
import { normalize } from '../domain/catalog';
import { checkRound, priorityLabels, targetFor } from '../domain/questions';
import { AccuracyTarget } from '../state/target';
import { DatePicker } from './DatePicker';
import { Field } from './Field';
import { Modal } from './Modal';
import { SelectMenu } from './SelectMenu';
import { parseTarget, targetRange } from './TargetInput';
import { Autocomplete, AutocompleteContent, AutocompleteEmpty, AutocompleteInput, AutocompleteItem, AutocompleteList } from './ui/autocomplete';
import { common } from '../i18n/common';
import { localized, messages } from '../i18n/locale';
import en from '../locales/en-US/components/QuestionDialogs';
import pt from '../locales/pt-BR/components/QuestionDialogs';

const msg = messages(en, pt);

const Footer = ({ error, submit }: { error: string; submit: string }) => (
  <>
    {error && (
      <p class="mt-3 text-xs text-danger" role="alert">
        {error}
      </p>
    )}
    <div class="mt-5 flex justify-end gap-2">
      <Dialog.Close className="btn">{common.cancel}</Dialog.Close>
      <button type="submit" class="btn-primary">
        {submit}
      </button>
    </div>
  </>
);

/** The subject, found by typing part of its name (`@shadcn-space/autocomplete-01`). */
function SubjectField({ value, subjects, onChange }: { value: string; subjects: Subject[]; onChange: (value: string) => void }) {
  const id = useId();
  // Null until something is typed: the field then shows the choice, and the list every subject.
  const [query, setQuery] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const chosen = subjects.find((s) => String(s.id) === value)?.name ?? '';
  const matches = subjects.filter((s) => normalize(s.name).includes(normalize(query ?? '')));
  const choose = (next: string) => {
    onChange(next);
    setQuery(null);
    setOpen(false);
  };

  return (
    // Not in a <label>, which would pass the clicks on the list to the field.
    <div class="col-span-2 min-w-0">
      <label for={id} class="mb-1 block text-xs text-fg-2">
        {common.subject}
      </label>
      <div class="relative">
        <Autocomplete
          value={value || null}
          onValueChange={(next: string | null) => choose(next ?? '')}
          inputValue={query ?? chosen}
          onInputValueChange={(text: string) => {
            setQuery(text);
            if (!text) onChange('');
          }}
          open={open}
          onOpenChange={setOpen}
        >
          <AutocompleteInput
            id={id}
            placeholder={common.chooseSubject}
            autocomplete="off"
            className="field h-9 w-full pointer-coarse:min-h-11"
            onFocus={(e: FocusEvent) => (e.currentTarget as HTMLInputElement).select()}
            onClick={() => setOpen(true)}
            onBlur={() => {
              // A name typed in full counts; anything else gives way to the choice already made.
              const typed = subjects.find((s) => normalize(s.name) === normalize(query ?? ''));
              if (typed) onChange(String(typed.id));
              setQuery(null);
              setOpen(false);
            }}
            onKeyDown={(e: KeyboardEvent) => {
              // Closes the list only, not the dialog around it.
              if (e.key === 'Escape' && open) e.stopPropagation();
              // With nothing highlighted, Enter takes the first match.
              const highlighted = (e.currentTarget as HTMLInputElement).getAttribute('aria-activedescendant');
              if (e.key === 'Enter' && open && !highlighted && query?.trim() && matches[0]) choose(String(matches[0].id));
            }}
          />
          <AutocompleteContent inline className="bg-panel">
            <AutocompleteList className="max-h-56">
              {matches.length === 0 && <AutocompleteEmpty>{msg.noSubject}</AutocompleteEmpty>}
              {matches.map((s) => (
                <AutocompleteItem key={s.id} value={String(s.id)} label={s.name}>
                  {s.name}
                </AutocompleteItem>
              ))}
            </AutocompleteList>
          </AutocompleteContent>
        </Autocomplete>
      </div>
    </div>
  );
}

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
        if (!draft.topic.trim()) return setError(common.enterTopic);
        // Only a topic that already lost its subject may stay without one.
        if (!draft.subject && !(topic && topic.subject_id === null)) return setError(common.chooseSubjectError);
        if (topic) {
          const checked = checkRound(topic.rounds, 0, { ...topic.rounds[0], date: studyDate }, todayInSaoPaulo(), gaps);
          if ('error' in checked) return setError(checked.error);
        }
        const accuracyTarget = parseTarget(draft.target);
        if (accuracyTarget === undefined) return setError(targetRange());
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
        <SubjectField {...choose('subject')} subjects={subjects} />
        <Field label={common.topic} class="col-span-2">
          <input class="field w-full" autocomplete="off" {...bind('topic')} />
        </Field>
        <Field label={msg.priority}>
          <SelectMenu
            {...choose('priority')}
            options={[{ value: '', label: '—' }, ...PRIORITIES.map((p) => ({ value: p, label: priorityLabels()[p] }))]}
          />
        </Field>
        <Field label={msg.studyDate}>
          <DatePicker label={msg.studyDate} value={studyDate} onChange={setStudyDate} />
        </Field>
        <Field label={msg.target}>
          <input class="field num w-full" inputMode="numeric" autocomplete="off" placeholder={String(inherited)} {...bind('target')} />
        </Field>
      </div>
      <p class="num mt-2 text-xs text-fg-2">{msg.priorityTarget(targetFor((draft.priority || null) as Priority | null))}</p>
      <Footer error={error} submit={topic ? common.save : common.add} />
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

const TITLES = localized(() => ({
  add: msg.add,
  edit: msg.edit,
}));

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
    <Modal open={dialog !== null} onClose={onClose} title={TITLES()[shown.kind]}>
      {shown.kind === 'add' && (
        <TopicForm gaps={gaps} topic={null} subjects={subjects} subjectId={subjectId} onSave={(input) => done(() => actions.onAdd(input))} />
      )}
      {shown.kind === 'edit' && (
        <TopicForm gaps={gaps} topic={shown.topic} subjects={subjects} onSave={(input) => done(() => actions.onUpdate(shown.topic.id, input))} />
      )}
    </Modal>
  );
}
