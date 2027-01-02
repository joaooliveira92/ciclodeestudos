import { useContext, useState } from 'preact/hooks';
import type { Activity } from '../db/types';
import { byDay, countLabel, dayTotals, formatMinutes } from '../domain/activity';
import { isActive } from '../domain/calc';
import { addDays } from '../domain/calendar';
import { formatDate } from '../domain/date';
import { Catalog } from '../state/catalog';
import { useToday } from '../state/useToday';
import { ActivityRow } from './ActivityRow';
import { DatePicker } from './DatePicker';
import { Field } from './Field';
import { PanelHeader } from './PanelHeader';
import { SelectMenu } from './SelectMenu';
import { common } from '../i18n/common';
import { messages } from '../i18n/locale';
import en from '../locales/en-US/components/ActivityHistory';
import pt from '../locales/pt-BR/components/ActivityHistory';

const msg = messages(en, pt);

interface Props {
  activities: Activity[];
  /** From the address: what the filters start on. */
  subjectId: number | null;
  topicId: number | null;
}

export function ActivityHistory({ activities, ...asked }: Props) {
  const { subjects, questions } = useContext(Catalog);
  const today = useToday();
  const [subject, setSubject] = useState(String(asked.subjectId ?? ''));
  const [topic, setTopic] = useState(String(asked.topicId ?? ''));
  // Null follows the last two weeks, also past midnight.
  const [fromChosen, setFrom] = useState<string | null>(null);
  const [toChosen, setTo] = useState<string | null>(null);
  // A topic asked for by the address is shown from its first activity, however old.
  const recent = addDays(today, -13);
  const first = activities.reduce((date, a) => (a.topic_id === asked.topicId && a.date < date ? a.date : date), recent);
  const from = fromChosen ?? (asked.topicId === null ? recent : first);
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
      <aside class="panel space-y-3 p-4" aria-label={msg.filters}>
        <Field label={common.subject}>
          <SelectMenu
            value={String(subjectId ?? '')}
            options={[{ value: '', label: common.all }, ...subjects.filter(isActive).map((s) => ({ value: String(s.id), label: s.name }))]}
            onChange={(value) => {
              setSubject(value);
              setTopic('');
            }}
          />
        </Field>
        <Field label={common.topic}>
          <SelectMenu
            value={String(topicId ?? '')}
            options={[{ value: '', label: msg.allTopics }, ...topics.map((t) => ({ value: String(t.id), label: t.topic }))]}
            disabled={topics.length === 0}
            onChange={setTopic}
          />
        </Field>
        <Field label={msg.from}>
          <DatePicker label={msg.from} value={from} clearable={false} onChange={setFrom} />
        </Field>
        <Field label={msg.to}>
          <DatePicker label={msg.to} value={to} clearable={false} onChange={setTo} />
        </Field>
      </aside>

      <section class="panel" aria-labelledby="history-title">
        <PanelHeader id="history-title" eyebrow={msg.activities} title={msg.title}>
          <a class="btn" href="#new-activity" data-cmd="new-activity">
            {common.registerActivity}
          </a>
        </PanelHeader>
        <p class="px-5 py-3 text-xs text-fg-2" role="status">
          {from > to ? msg.inverted : `${countLabel(shown.length)}, ${formatMinutes(total)}.`}
        </p>
        {days.map((day) => (
          <div key={day.date} class="border-t border-line">
            <h3 class="flex flex-wrap items-baseline justify-between gap-2 bg-surface px-5 py-2 text-[13px] font-semibold">
              <span class="num">{formatDate(day.date)}</span>
              <span class="text-xs font-normal text-fg-2">{dayTotals(day)}</span>
            </h3>
            <ul class="divide-y divide-line" aria-label={msg.on(formatDate(day.date))}>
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
