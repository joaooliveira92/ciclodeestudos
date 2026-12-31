import { useContext } from 'preact/hooks';
import type { Activity } from '../db/types';
import { efficiency, formatMinutes, formatPauses } from '../domain/activity';
import { formatDate } from '../domain/date';
import { accuracy, formatAccuracy } from '../domain/questions';
import { Catalog } from '../state/catalog';
import { SubjectMark } from './SubjectMark';

/** One activity, linking to where it is edited. */
export function ActivityRow({ activity, date = false }: { activity: Activity; date?: boolean }) {
  const { subjects, questions } = useContext(Catalog);
  const name = subjects.find((s) => s.id === activity.subject_id)?.name.trim() || 'Sem nome';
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
            Pausas: {formatPauses(activity.pause_count, activity.pause_seconds)} · Eficiência:{' '}
            {formatAccuracy(efficiency(activity.duration_seconds, activity.pause_seconds))}
          </span>
          {activity.questions_total !== null && (
            <span class="num block text-xs text-fg-3">
              Exercícios feitos: {activity.questions_total} · Acertos: {activity.questions_correct}
              {activity.questions_total > 0 && ` (${formatAccuracy(accuracy(activity.questions_correct!, activity.questions_total))})`}
            </span>
          )}
          {activity.pages_read !== null && <span class="num block text-xs text-fg-3">Páginas lidas: {activity.pages_read}</span>}
          {activity.notes && <span class="block truncate text-xs text-fg-3">{activity.notes}</span>}
        </span>
        <span class="shrink-0 text-right">
          <span class="num block whitespace-nowrap">{formatMinutes(activity.minutes)}</span>
          <span class="block text-[11px] text-fg-3">de foco</span>
        </span>
      </a>
    </li>
  );
}
