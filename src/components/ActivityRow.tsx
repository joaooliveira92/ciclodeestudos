import { useContext } from 'preact/hooks';
import type { Activity } from '../db/types';
import { efficiency, formatMinutes, formatPauses } from '../domain/activity';
import { formatDate } from '../domain/date';
import { accuracy, formatAccuracy } from '../domain/questions';
import { Catalog } from '../state/catalog';
import { questionTypeLabels } from './QuestionFields';
import { SubjectMark } from './SubjectMark';
import { common } from '../i18n/common';
import { messages } from '../i18n/locale';
import en from '../locales/en-US/components/ActivityRow';
import pt from '../locales/pt-BR/components/ActivityRow';

const msg = messages(en, pt);

/** A muted label and its value, which never break apart. */
function Token({ label, value, after }: { label: string; value: string | number; after?: string }) {
  return (
    <span class="whitespace-nowrap">
      {label} <span class="num text-fg-2">{value}</span>
      {after && ` ${after}`}
    </span>
  );
}

/** One activity, linking to where it is edited. The divider above it starts at the subject, clear of the times. */
export function ActivityRow({ activity, date = false }: { activity: Activity; date?: boolean }) {
  const { subjects, questions } = useContext(Catalog);
  const name = subjects.find((s) => s.id === activity.subject_id)?.name.trim() || common.noName;
  const topic = questions.find((t) => t.id === activity.topic_id)?.topic;
  const { questions_total: total, questions_correct: correct } = activity;
  return (
    <li data-row="activity" tabIndex={-1} class="group">
      <a href={`#activity/${activity.id}`} class="flex items-baseline gap-3 px-5 hover:bg-surface">
        <span class="num shrink-0 py-3 text-xs text-fg-2">
          {date && <span class="block">{formatDate(activity.date)}</span>}
          {activity.start_time ?? '--:--'}
        </span>
        <span class="flex min-w-0 flex-1 items-baseline gap-3 border-t border-line py-3 group-first:border-t-0">
          <span class="min-w-0 flex-1 break-words">
            <SubjectMark id={activity.subject_id} class="mr-2" />
            <span class="font-medium">{name}</span>
            {topic && <span class="block text-xs text-fg-2">{topic}</span>}
            <span class="mt-1 flex flex-wrap gap-x-3 text-xs text-fg-3">
              <Token label={msg.pauses} value={formatPauses(activity.pause_count, activity.pause_seconds)} />
              <Token label={msg.efficiency} value={formatAccuracy(efficiency(activity.duration_seconds, activity.pause_seconds))} />
              {total !== null && (
                <Token
                  label={msg.questions}
                  value={total > 0 ? `${correct}/${total} · ${formatAccuracy(accuracy(correct!, total))}` : total}
                  after={total > 0 ? msg.accuracy : undefined}
                />
              )}
              {activity.question_type && <span class="whitespace-nowrap">{questionTypeLabels()[activity.question_type]}</span>}
              {activity.pages_read !== null && <Token label={msg.pages} value={activity.pages_read} />}
            </span>
            {activity.notes && <span class="block truncate text-xs text-fg-3">{activity.notes}</span>}
          </span>
          <span class="shrink-0 text-right">
            <span class="num block whitespace-nowrap">{formatMinutes(activity.minutes)}</span>
            <span class="block text-[11px] text-fg-3">{msg.focus}</span>
          </span>
        </span>
      </a>
    </li>
  );
}
