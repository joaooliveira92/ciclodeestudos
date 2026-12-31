import { useContext, useState } from 'preact/hooks';
import type { Activity } from '../db/types';
import { byDay, countLabel, formatMinutes } from '../domain/activity';
import { isActive } from '../domain/calc';
import { addDays } from '../domain/calendar';
import { formatDate } from '../domain/date';
import { Catalog } from '../state/catalog';
import { useToday } from '../state/useToday';
import { ActivityRow } from './ActivityRow';
import { DatePicker } from './DatePicker';
import { Field } from './Field';
import { PanelHeader } from './PanelHeader';

export function ActivityHistory({ activities }: { activities: Activity[] }) {
  const { subjects, questions } = useContext(Catalog);
  const today = useToday();
  const [subject, setSubject] = useState('');
  const [topic, setTopic] = useState('');
  // Null follows the last two weeks, also past midnight.
  const [fromChosen, setFrom] = useState<string | null>(null);
  const [toChosen, setTo] = useState<string | null>(null);
  const from = fromChosen ?? addDays(today, -13);
  const to = toChosen ?? today;

  const subjectId = subjects.find((s) => String(s.id) === subject)?.id;
  const topics = questions.filter((t) => subjectId !== undefined && t.subject_id === subjectId);
  const topicId = topics.find((t) => String(t.id) === topic)?.id;
  const shown = activities.filter(
    (a) =>
      a.date >= from &&
      a.date <= to &&
      (subjectId === undefined || a.subject_id === subjectId) &&
      (topicId === undefined || a.topic_id === topicId),
  );
  const days = byDay(shown.slice().reverse());
  const total = days.reduce((n, d) => n + d.minutes, 0);

  return (
    <div class="grid gap-6 md:grid-cols-[16rem_minmax(0,1fr)] md:items-start">
      <aside class="panel space-y-3 p-4" aria-label="Filtros">
        <Field label="Disciplina">
          <select
            class="field w-full"
            value={subjectId ?? ''}
            onChange={(e) => {
              setSubject(e.currentTarget.value);
              setTopic('');
            }}
          >
            <option value="">Todas</option>
            {subjects.filter(isActive).map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Conteúdo">
          <select class="field w-full" value={topicId ?? ''} disabled={topics.length === 0} onChange={(e) => setTopic(e.currentTarget.value)}>
            <option value="">Todos</option>
            {topics.map((t) => (
              <option key={t.id} value={t.id}>
                {t.topic}
              </option>
            ))}
          </select>
        </Field>
        <Field label="De">
          <DatePicker label="De" value={from} clearable={false} onChange={setFrom} />
        </Field>
        <Field label="Até">
          <DatePicker label="Até" value={to} clearable={false} onChange={setTo} />
        </Field>
      </aside>

      <section class="panel" aria-labelledby="history-title">
        <PanelHeader id="history-title" eyebrow="Atividades" title="Histórico">
          <a class="btn" href="#nova-atividade">
            Registrar atividade
          </a>
        </PanelHeader>
        <p class="px-5 py-3 text-xs text-fg-2" role="status">
          {from > to ? 'A data inicial é depois da final.' : `${countLabel(shown.length)}, ${formatMinutes(total)}.`}
        </p>
        {days.map((day) => (
          <div key={day.date} class="border-t border-line">
            <h3 class="flex flex-wrap items-baseline justify-between gap-2 bg-surface px-5 py-2 text-[13px] font-semibold">
              <span class="num">{formatDate(day.date)}</span>
              <span class="text-xs font-normal text-fg-2">
                {countLabel(day.activities.length)} · {formatMinutes(day.minutes)}
              </span>
            </h3>
            <ul class="divide-y divide-line" aria-label={`Atividades de ${formatDate(day.date)}`}>
              {day.activities.map((a) => (
                <ActivityRow key={a.id} activity={a} />
              ))}
            </ul>
          </div>
        ))}
      </section>
    </div>
  );
}
