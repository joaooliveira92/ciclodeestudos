import { useContext } from 'preact/hooks';
import type { Activity } from '../db/types';
import { efficiency, formatMinutes, formatPauses } from '../domain/activity';
import { formatDate } from '../domain/date';
import { accuracy, formatAccuracy } from '../domain/questions';
import { Catalog } from '../state/catalog';
import { QUESTION_TYPE_LABELS } from './QuestionFields';
import { SubjectMark } from './SubjectMark';
import { common } from '../i18n/common';
import { messages } from '../i18n/locale';

const msg = messages(
  {
    pauses: 'Pausas',
    efficiency: 'Eficiência',
    done: 'Exercícios feitos',
    correct: 'Acertos',
    focus: 'de foco',
    pages: 'Páginas lidas',
  },
  {
    pauses: 'Pauses',
    efficiency: 'Efficiency',
    done: 'Questions done',
    correct: 'Correct',
    focus: 'focus',
    pages: 'Pages read',
  },
);

/** One activity, linking to where it is edited. */
export function ActivityRow({ activity, date = false }: { activity: Activity; date?: boolean }) {
  const { subjects, questions } = useContext(Catalog);
  const name = subjects.find((s) => s.id === activity.subject_id)?.name.trim() || common.noName;
  const topic = questions.find((t) => t.id === activity.topic_id)?.topic;
  return (
    <li data-row="activity" tabIndex={-1}>
      <a href={`#atividade/${activity.id}`} class="flex items-center gap-3 px-5 py-2.5 hover:bg-surface">
        <span class="num shrink-0 text-xs text-fg-2">
          {date && <span class="block">{formatDate(activity.date)}</span>}
          {activity.start_time ?? '--:--'}
        </span>
        <span class="min-w-0 flex-1 break-words">
          <SubjectMark id={activity.subject_id} class="mr-2" />
          <span class="font-medium">{name}</span>
          {topic && <span class="block text-xs text-fg-2">{topic}</span>}
          <span class="num block text-xs text-fg-3">
            {msg.pauses}: {formatPauses(activity.pause_count, activity.pause_seconds)} · {msg.efficiency}:{' '}
            {formatAccuracy(efficiency(activity.duration_seconds, activity.pause_seconds))}
          </span>
          {activity.questions_total !== null && (
            <span class="num block text-xs text-fg-3">
              {msg.done}: {activity.questions_total} · {msg.correct}: {activity.questions_correct}
              {activity.questions_total > 0 && ` (${formatAccuracy(accuracy(activity.questions_correct!, activity.questions_total))})`}
              {activity.question_type && ` · ${QUESTION_TYPE_LABELS[activity.question_type]}`}
            </span>
          )}
          {activity.pages_read !== null && <span class="num block text-xs text-fg-3">{msg.pages}: {activity.pages_read}</span>}
          {activity.notes && <span class="block truncate text-xs text-fg-3">{activity.notes}</span>}
        </span>
        <span class="shrink-0 text-right">
          <span class="num block whitespace-nowrap">{formatMinutes(activity.minutes)}</span>
          <span class="block text-[11px] text-fg-3">{msg.focus}</span>
        </span>
      </a>
    </li>
  );
}
