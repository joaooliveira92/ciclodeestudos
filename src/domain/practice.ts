/**
 * Questions answered in study sessions, counted beside the ledger's passes. A result with a topic
 * belongs to that topic, wherever it now is; one without belongs to the session's subject. One that
 * a pass holds, because the session recorded it, is counted there alone.
 */
import type { Activity, QuestionTopic, Results } from '../db/types';

/** Questions answered outside the ledger's passes. */
export interface PracticeResult extends Results {
  date: string;
  subjectId: number | null;
  /** Null when the session named no topic, or it was deleted. */
  topicId: number | null;
}

export function sessionResults(activities: Activity[], topics: QuestionTopic[]): PracticeResult[] {
  const byId = new Map(topics.map((t) => [t.id, t]));
  return activities.flatMap(({ date, subject_id, topic_id, review_round, questions_total: total, questions_correct: correct }) => {
    if (!total) return [];
    const topic = byId.get(topic_id!);
    // Already on the pass this session recorded, while that pass has a result.
    if (topic && review_round !== null && topic.rounds[review_round].total !== null) return [];
    return [{ date, total, correct: correct!, topicId: topic?.id ?? null, subjectId: topic ? topic.subject_id : subject_id }];
  });
}

/** The ledger with each topic's session results on it. Topics without any keep their identity. */
export function withSessions(topics: QuestionTopic[], results: PracticeResult[]): QuestionTopic[] {
  const sums = new Map<number, Results>();
  for (const { topicId, total, correct } of results) {
    if (topicId === null) continue;
    const sum = sums.get(topicId) ?? { total: 0, correct: 0 };
    sums.set(topicId, { total: sum.total + total, correct: sum.correct + correct });
  }
  if (sums.size === 0) return topics;
  return topics.map((topic) => (sums.has(topic.id) ? { ...topic, sessions: sums.get(topic.id)! } : topic));
}
