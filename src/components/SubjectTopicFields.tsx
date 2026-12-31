import { useContext, useState } from 'preact/hooks';
import { isActive } from '../domain/calc';
import { isNameTaken, normalize } from '../domain/catalog';
import { lazy, loadFailed } from '../lazy';
import { Catalog } from '../state/catalog';
import { SelectMenu } from './SelectMenu';
import SubjectAutocomplete from './shadcn-space/autocomplete/autocomplete-07';
import { common } from '../i18n/common';
import { messages } from '../i18n/locale';

const msg = messages(
  {
    newSubject: '+ Nova disciplina…',
    editSubject: 'Editar disciplina…',
    topicOptional: 'Assunto (opcional)',
    newTopic: '+ Novo assunto…',
    editTopic: 'Editar assunto…',
    title: (edit: boolean, what: 'subject' | 'topic'): string =>
      what === 'subject' ? (edit ? 'Editar disciplina' : 'Nova disciplina') : edit ? 'Editar assunto' : 'Novo assunto',
    enterName: 'Informe o nome.',
    name: 'Nome',
  },
  {
    newSubject: '+ New subject…',
    editSubject: 'Edit subject…',
    topicOptional: 'Topic (optional)',
    newTopic: '+ New topic…',
    editTopic: 'Edit topic…',
    title: (edit: boolean, what: 'subject' | 'topic'): string =>
      what === 'subject' ? (edit ? 'Edit subject' : 'New subject') : edit ? 'Edit topic' : 'New topic',
    enterName: 'Enter the name.',
    name: 'Name',
  },
);

const Modal = lazy(() => import('./Modal').then((m) => m.Modal));

const NEW = 'new';
const EDIT = 'edit';

type Naming = { what: 'subject' | 'topic'; edit: boolean };

interface Props {
  subjectId: number | null;
  topicId: number | null;
  onChange: (subjectId: number | null, topicId: number | null) => void;
  /** Also offers to rename what is chosen. */
  editable?: boolean;
  /** Shown as captions; without them the selects are only named for assistive tech. */
  captions?: boolean;
  class?: string;
  /** Picks the subject by typing its name. */
  searchable?: boolean;
}

/** The subject and topic selectors, which can register either without leaving the form. */
export function SubjectTopicFields({ subjectId, topicId, onChange, editable = false, captions = true, class: className = '', searchable = false }: Props) {
  const { subjects, questions, actions } = useContext(Catalog);
  const [naming, setNaming] = useState<Naming | null>(null);
  const named = subjects.filter(isActive);
  const subject = named.find((s) => s.id === subjectId);
  const topics = questions.filter((t) => subject && t.subject_id === subject.id);
  const topic = topics.find((t) => t.id === topicId);

  const ask = (next: Naming) => Modal.need().then(() => setNaming(next), loadFailed);

  /** The two entries that open a dialog leave what was chosen as it is. */
  const pick = (what: Naming['what'], choose: (id: number | null) => void) => (value: string) => {
    if (value === NEW || value === EDIT) void ask({ what, edit: value === EDIT });
    else choose(value === '' ? null : Number(value));
  };

  const subjectChoices = named.map((s) => ({ value: String(s.id), label: s.name }));
  const subjectActions = [{ value: NEW, label: msg.newSubject }, ...(editable && subject ? [{ value: EDIT, label: msg.editSubject }] : [])];
  const pickSubject = pick('subject', (id) => onChange(id, null));

  const field = (caption: string, control: preact.JSX.Element) => (
    <label class="block min-w-0">
      <span class={captions ? 'mb-1 block text-xs text-fg-2' : 'sr-only'}>{caption}</span>
      {control}
    </label>
  );

  return (
    <div class={`grid min-w-0 grid-cols-2 gap-3 ${className}`}>
      {searchable ? (
        // Not in a <label>, which would pass the clicks on the list to the field.
        <div class="min-w-0">
          <SubjectAutocomplete
            aria-label={common.subject}
            placeholder={common.subject}
            value={String(subject?.id ?? '')}
            options={subjectChoices}
            actions={subjectActions}
            onChange={pickSubject}
          />
        </div>
      ) : (
        field(
          common.subject,
          <SelectMenu
            value={String(subject?.id ?? '')}
            options={[{ value: '', label: captions ? common.chooseSubject : common.subject }, ...subjectChoices]}
            actions={subjectActions}
            onChange={pickSubject}
          />,
        )
      )}
      {field(
        msg.topicOptional,
        <SelectMenu
          value={String(topic?.id ?? '')}
          options={[{ value: '', label: captions ? '—' : common.topic }, ...topics.map((t) => ({ value: String(t.id), label: t.topic }))]}
          actions={[
            { value: NEW, label: msg.newTopic },
            ...(editable && topic ? [{ value: EDIT, label: msg.editTopic }] : []),
          ]}
          disabled={!subject}
          onChange={pick('topic', (id) => onChange(subjectId, id))}
        />,
      )}
      {naming && (
        <NameDialog
          title={msg.title(naming.edit, naming.what)}
          initial={naming.edit ? (naming.what === 'subject' ? subject!.name : topic!.topic) : ''}
          onClose={() => setNaming(null)}
          check={(name) => {
            if (naming.what === 'subject') {
              return isNameTaken(subjects, name, naming.edit ? subject!.id : undefined) ? common.nameTaken(name) : '';
            }
            const taken = topics.some((t) => (!naming.edit || t.id !== topic!.id) && normalize(t.topic) === normalize(name));
            return taken ? common.topicTaken(subject!.name, name) : '';
          }}
          onSave={async (name) => {
            setNaming(null);
            if (naming.what === 'subject') {
              if (naming.edit) return void actions.updateSubject(subject!.id, { name });
              const id = await actions.createSubject(name);
              if (id !== null) onChange(id, null);
            } else {
              if (naming.edit) return void actions.updateQuestionTopic(topic!.id, { topic: name });
              const id = await actions.createTopic(subject!.id, name);
              if (id !== null) onChange(subject!.id, id);
            }
          }}
        />
      )}
    </div>
  );
}

interface DialogProps {
  title: string;
  initial: string;
  /** Why the name can't be used, or nothing. */
  check: (name: string) => string;
  onSave: (name: string) => void;
  onClose: () => void;
}

function NameDialog({ title, initial, check, onSave, onClose }: DialogProps) {
  const [name, setName] = useState(initial);
  const [error, setError] = useState('');

  const submit = (e: Event) => {
    e.preventDefault();
    // Inside another form, which this one must not submit.
    e.stopPropagation();
    const typed = name.trim();
    const why = typed ? check(typed) : msg.enterName;
    if (why) return setError(why);
    onSave(typed);
  };

  return (
    <Modal open onClose={onClose} title={title}>
      <form class="mt-4" onSubmit={submit} noValidate>
        <label class="block">
          <span class="mb-1 block text-xs text-fg-2">{msg.name}</span>
          <input class="field w-full" autocomplete="off" autoFocus value={name} onInput={(e) => setName(e.currentTarget.value)} />
        </label>
        {error && (
          <p class="mt-2 text-xs text-danger" role="alert">
            {error}
          </p>
        )}
        <div class="mt-4 flex justify-end gap-2">
          <button type="button" class="btn" onClick={onClose}>
            {common.cancel}
          </button>
          <button type="submit" class="btn-primary">
            {common.save}
          </button>
        </div>
      </form>
    </Modal>
  );
}
