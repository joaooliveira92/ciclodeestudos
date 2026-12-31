import { useContext, useState } from 'preact/hooks';
import { isActive } from '../domain/calc';
import { isNameTaken, normalize } from '../domain/catalog';
import { lazy, loadFailed } from '../lazy';
import { Catalog } from '../state/catalog';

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
}

/** The subject and topic selectors, which can register either without leaving the form. */
export function SubjectTopicFields({ subjectId, topicId, onChange, editable = false, captions = true, class: className = '' }: Props) {
  const { subjects, questions, actions } = useContext(Catalog);
  const [naming, setNaming] = useState<Naming | null>(null);
  const named = subjects.filter(isActive);
  const subject = named.find((s) => s.id === subjectId);
  const topics = questions.filter((t) => subject && t.subject_id === subject.id);
  const topic = topics.find((t) => t.id === topicId);

  const ask = (next: Naming) => Modal.need().then(() => setNaming(next), loadFailed);

  /** The two entries that open a dialog are put back to what was chosen. */
  const pick = (what: Naming['what'], current: number | undefined, choose: (id: number | null) => void) => (e: Event) => {
    const select = e.currentTarget as HTMLSelectElement;
    const { value } = select;
    if (value === NEW || value === EDIT) {
      select.value = String(current ?? '');
      void ask({ what, edit: value === EDIT });
    } else choose(value === '' ? null : Number(value));
  };

  const field = (caption: string, control: preact.JSX.Element) => (
    <label class="block min-w-0">
      <span class={captions ? 'mb-1 block text-xs text-fg-2' : 'sr-only'}>{caption}</span>
      {control}
    </label>
  );

  return (
    <div class={`grid min-w-0 grid-cols-2 gap-3 ${className}`}>
      {field(
        'Disciplina',
        <select class="field w-full" value={subject?.id ?? ''} onChange={pick('subject', subject?.id, (id) => onChange(id, null))}>
          <option value="">{captions ? 'Escolha a disciplina' : 'Disciplina'}</option>
          {named.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
          <option value={NEW}>+ Nova disciplina…</option>
          {editable && subject && <option value={EDIT}>Editar disciplina…</option>}
        </select>,
      )}
      {field(
        'Conteúdo (opcional)',
        <select class="field w-full" value={topic?.id ?? ''} disabled={!subject} onChange={pick('topic', topic?.id, (id) => onChange(subjectId, id))}>
          <option value="">{captions ? '—' : 'Conteúdo'}</option>
          {topics.map((t) => (
            <option key={t.id} value={t.id}>
              {t.topic}
            </option>
          ))}
          <option value={NEW}>+ Novo conteúdo…</option>
          {editable && topic && <option value={EDIT}>Editar conteúdo…</option>}
        </select>,
      )}
      {naming && (
        <NameDialog
          title={`${naming.edit ? 'Editar' : naming.what === 'subject' ? 'Nova' : 'Novo'} ${naming.what === 'subject' ? 'disciplina' : 'conteúdo'}`}
          initial={naming.edit ? (naming.what === 'subject' ? subject!.name : topic!.topic) : ''}
          onClose={() => setNaming(null)}
          check={(name) => {
            if (naming.what === 'subject') {
              return isNameTaken(subjects, name, naming.edit ? subject!.id : undefined) ? `Já existe uma disciplina chamada “${name}”.` : '';
            }
            const taken = topics.some((t) => (!naming.edit || t.id !== topic!.id) && normalize(t.topic) === normalize(name));
            return taken ? `${subject!.name} já tem o conteúdo “${name}”.` : '';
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
    const why = typed ? check(typed) : 'Informe o nome.';
    if (why) return setError(why);
    onSave(typed);
  };

  return (
    <Modal open onClose={onClose} title={title}>
      <form class="mt-4" onSubmit={submit} noValidate>
        <label class="block">
          <span class="mb-1 block text-xs text-fg-2">Nome</span>
          <input class="field w-full" autocomplete="off" autoFocus value={name} onInput={(e) => setName(e.currentTarget.value)} />
        </label>
        {error && (
          <p class="mt-2 text-xs text-danger" role="alert">
            {error}
          </p>
        )}
        <div class="mt-4 flex justify-end gap-2">
          <button type="button" class="btn" onClick={onClose}>
            Cancelar
          </button>
          <button type="submit" class="btn-primary">
            Salvar
          </button>
        </div>
      </form>
    </Modal>
  );
}
