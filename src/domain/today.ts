/** What "Hoje" shows: the block to study, the reviews due and the effort so far. */
import type { QuestionTopic, StudyCursor } from '../db/types';
import type { CycleItem } from './calc';
import { blockTime } from './progress';
import { dueDates, PRIORITY_RANK, reviewStatuses } from './questions';

export interface NextStudy {
  item: CycleItem;
  /** Whole minutes of the block still to study; null while the cycle has no time to share. */
  minutes: number | null;
  /** The block was left unfinished. */
  continuing: boolean;
}

/**
 * The block the student stopped in, while part of it is left. Otherwise the next subject, as set in
 * "Onde continuar" or by the order of the cycle.
 */
export function nextStudy(items: CycleItem[], cursor: StudyCursor): NextStudy | null {
  if (items.length === 0) return null;
  const at = items.findIndex((i) => i.subject.id === cursor.stopped_subject_id);
  const stopped = items[at];
  if (stopped && cursor.elapsed_minutes > 0) {
    const { remaining } = blockTime(stopped.allocated, cursor.elapsed_minutes);
    if (remaining) return { item: stopped, minutes: remaining, continuing: true };
  }
  const item = items.find((i) => i.subject.id === cursor.next_subject_id) ?? items[(at + 1) % items.length];
  const minutes = item.allocated === null ? 0 : Math.round(item.allocated);
  return { item, minutes: minutes || null, continuing: false };
}

export interface DueReview {
  topic: QuestionTopic;
  /** The pass to do: 1 for R1. */
  index: number;
  due: string;
}

/** One review for each topic that has one due, the longest waiting first, then by priority. */
export function dueReviews(topics: QuestionTopic[], today: string, gaps: number[]): DueReview[] {
  const list: DueReview[] = [];
  for (const topic of topics) {
    const index = reviewStatuses(topic, today, gaps).findIndex((s) => s === 'late' || s === 'today') + 1;
    if (index > 0) list.push({ topic, index, due: dueDates(topic.rounds, gaps)[index]! });
  }
  const rank = ({ topic }: DueReview) => (topic.priority ? PRIORITY_RANK[topic.priority] : 0);
  return list.sort((a, b) => a.due.localeCompare(b.due) || rank(b) - rank(a));
}
