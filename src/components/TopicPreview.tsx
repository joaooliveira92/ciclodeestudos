import { PreviewCard } from '@base-ui/react/preview-card';
import type { VNode } from 'preact';
import type { QuestionTopic } from '../db/types';
import { formatDate } from '../domain/date';
import { formatDecimal } from '../domain/format';
import { accuracy, formatAccuracy, openDates, passCount, priorityLabels, roundLabels, targetFor, thinScore, topicTotals } from '../domain/questions';
import { useTone } from '../state/target';
import { useToday } from '../state/useToday';
import { common } from '../i18n/common';
import { messages } from '../i18n/locale';
import en from '../locales/en-US/components/TopicPreview';
import pt from '../locales/pt-BR/components/TopicPreview';

const msg = messages(en, pt);

/** The hover card of a topic's name: what the row leaves out, to read and nothing else. */
export function TopicPreview({ topic, subject, gaps, children }: { topic: QuestionTopic; subject?: string; gaps: number[]; children: VNode }) {
  const tone = useTone();
  const totals = topicTotals(topic);
  const due = openDates(topic.rounds, useToday(), gaps);
  return (
    <PreviewCard.Root>
      <PreviewCard.Trigger delay={400} render={children as any} />
      <PreviewCard.Portal>
        <PreviewCard.Positioner className="z-30" side="bottom" align="start" sideOffset={6} collisionPadding={8}>
          <PreviewCard.Popup className="floating w-72 rounded-lg border border-line-strong bg-panel p-3 text-xs text-fg-2 shadow-lg">
            <p class="text-[13px] font-medium break-words text-fg">{topic.topic}</p>
            <p class="mt-0.5">
              {subject ?? common.noSubject}
              {topic.priority && ` · ${msg.priority(priorityLabels()[topic.priority].toLowerCase())}`}
            </p>
            <p class="num mt-2">
              {msg.totals(formatDecimal(totals.total), targetFor(topic.priority), formatDecimal(totals.correct))}
            </p>
            <ul class="num mt-2 space-y-1 border-t border-line pt-2">
              {roundLabels().slice(0, passCount([topic], gaps)).map((label, i) => {
                const { total, correct } = topic.rounds[i];
                const ratio = total === null ? null : accuracy(correct!, total);
                return (
                  <li key={label} class="grid grid-cols-[3.5rem_1fr_auto] gap-2">
                    <span>{label}</span>
                    <span class="text-fg-3">{due[i] ? formatDate(due[i]!) : msg.noDate}</span>
                    <span class={ratio === null || thinScore(correct!, total!) ? 'text-fg-3' : tone(ratio)}>
                      {total === null ? '—' : `${correct}/${total} · ${formatAccuracy(ratio)}`}
                    </span>
                  </li>
                );
              })}
              {topic.sessions && (
                <li class="grid grid-cols-[3.5rem_1fr_auto] gap-2">
                  <span>{msg.sessions}</span>
                  <span />
                  <span class={thinScore(topic.sessions.correct, topic.sessions.total) ? 'text-fg-3' : tone(accuracy(topic.sessions.correct, topic.sessions.total))}>
                    {topic.sessions.correct}/{topic.sessions.total} · {formatAccuracy(accuracy(topic.sessions.correct, topic.sessions.total))}
                  </span>
                </li>
              )}
            </ul>
          </PreviewCard.Popup>
        </PreviewCard.Positioner>
      </PreviewCard.Portal>
    </PreviewCard.Root>
  );
}
