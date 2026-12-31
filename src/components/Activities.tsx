import { SubjectMark } from './SubjectMark';
import { Clock, Trash2 } from 'lucide-preact';
import { useState } from 'preact/hooks';
import { MAX_ACTIVITY_MINUTES, type Activity, type ActivityInput, type QuestionTopic, type Subject } from '../db/types';
import { isActive } from '../domain/calc';
import { formatDate } from '../domain/date';
import { formatHoursMinutes } from '../domain/format';
import { commitCounter } from '../domain/parse';
import { useToday } from '../state/useToday';
import { DatePicker } from './DatePicker';
import { EmptyState } from './EmptyState';
import { Field } from './Field';
import { PanelHeader } from './PanelHeader';

const PAGE = 50;

interface Props {
  subjects: Subject[];
  questions: QuestionTopic[];
  activities: Activity[];
  onAdd: (input: ActivityInput) => void;
  onDelete: (id: number) => void;
}

export function Activities({ subjects, questions, activities, onAdd, onDelete }: Props) {
  const today = useToday();
  const [subject, setSubject] = useState('');
  const [topic, setTopic] = useState('');
  const [minutes, setMinutes] = useState('');
  // Null follows today, also past midnight.
  const [date, setDate] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [shown, setShown] = useState(PAGE);

  const named = subjects.filter(isActive);
  if (named.length === 0) {
    return (
      <div class="panel">
        <EmptyState icon={Clock} title="Nenhuma matéria com nome" action={<a class="btn-primary" href="#ciclo">Ir para o Ciclo Pré</a>}>
          Uma atividade é o tempo dedicado a uma matéria.
        </EmptyState>
      </div>
    );
  }

  const chosen = named.find((s) => String(s.id) === subject) ?? (named.length === 1 ? named[0] : undefined);
  const contents = questions.filter((t) => t.subject_id === chosen?.id);
  const nameOf = new Map(subjects.map((s) => [s.id, s.name.trim() || 'Sem nome']));
  const topicOf = new Map(questions.map((t) => [t.id, t.topic]));
  const latest = activities.slice().reverse();

  const submit = (e: Event) => {
    e.preventDefault();
    const spent = commitCounter(minutes);
    if (!chosen) return setError('Escolha a disciplina.');
    if (!spent || spent > MAX_ACTIVITY_MINUTES) return setError(`Informe o tempo em minutos, de 1 a ${MAX_ACTIVITY_MINUTES}.`);
    if (date !== null && date > today) return setError('A atividade não pode estar no futuro.');
    setError('');
    onAdd({
      date: date ?? today,
      subjectId: chosen.id,
      topicId: contents.find((t) => String(t.id) === topic)?.id ?? null,
      minutes: spent,
    });
    setMinutes('');
  };

  return (
    <>
      <section class="panel" aria-labelledby="activity-title">
        <PanelHeader id="activity-title" eyebrow="Atividades" title="Registrar atividade" />
        <form class="p-5" onSubmit={submit} noValidate>
          <div class="grid grid-cols-2 items-end gap-3 lg:grid-cols-[1.4fr_1.6fr_8rem_10rem_auto]">
            <Field label="Disciplina" class="col-span-2 lg:col-span-1">
              <select
                class="field w-full"
                value={chosen?.id ?? ''}
                onChange={(e) => {
                  setSubject(e.currentTarget.value);
                  setTopic('');
                }}
              >
                <option value="">Escolha a disciplina</option>
                {named.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Conteúdo (opcional)" class="col-span-2 lg:col-span-1">
              <select class="field w-full" value={topic} disabled={contents.length === 0} onChange={(e) => setTopic(e.currentTarget.value)}>
                <option value="">{chosen && contents.length === 0 ? 'Nenhum conteúdo cadastrado' : '—'}</option>
                {contents.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.topic}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Tempo (min)">
              <input class="field num w-full text-right" inputMode="numeric" autocomplete="off" value={minutes} onInput={(e) => setMinutes(e.currentTarget.value)} />
            </Field>
            <Field label="Data">
              <DatePicker label="Data" value={date ?? today} clearable={false} onChange={setDate} />
            </Field>
            <button type="submit" class="btn-primary col-span-2 h-9! lg:col-span-1">
              Registrar
            </button>
          </div>
          {error && (
            <p class="mt-3 text-xs text-danger" role="alert">
              {error}
            </p>
          )}
          <p class="mt-3 text-xs text-fg-2">O tempo entra na CH estudada da matéria e nos gráficos de Acompanhamento.</p>
        </form>
      </section>

      <section class="panel" aria-labelledby="history-title">
        <PanelHeader id="history-title" eyebrow="Atividades" title="Registradas" />
        {latest.length === 0 ? (
          <p class="px-5 py-8 text-center text-fg-3">Nenhuma atividade registrada.</p>
        ) : (
          <ul class="divide-y divide-line" aria-label="Atividades registradas">
            {latest.slice(0, shown).map((activity) => {
              const name = nameOf.get(activity.subject_id)!;
              return (
                <li key={activity.id} class="flex items-center gap-3 px-5 py-2.5">
                  <span class="num shrink-0 text-xs text-fg-2">{formatDate(activity.date)}</span>
                  <span class="min-w-0 flex-1 break-words">
                    <SubjectMark id={activity.subject_id} class="mr-2" />
                    <span class="font-medium">{name}</span>
                    {activity.topic_id !== null && <span class="block text-xs text-fg-2">{topicOf.get(activity.topic_id)}</span>}
                  </span>
                  <span class="num whitespace-nowrap">{formatHoursMinutes(activity.minutes) ?? `${activity.minutes} min`}</span>
                  <button
                    type="button"
                    class="btn w-8 shrink-0 px-0!"
                    aria-label={`Excluir atividade de ${name} em ${formatDate(activity.date)}`}
                    title="Excluir"
                    onClick={() => onDelete(activity.id)}
                  >
                    <Trash2 size={14} aria-hidden="true" />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
        {latest.length > shown && (
          <div class="border-t border-line p-3 text-center">
            <button type="button" class="btn" onClick={() => setShown(shown + PAGE)}>
              Mostrar mais
            </button>
          </div>
        )}
      </section>
    </>
  );
}
