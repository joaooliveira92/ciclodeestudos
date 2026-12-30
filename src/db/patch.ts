import type { AppState, QuestionTopic, StatePatch } from './types';

/** The ledger stays ordered by id, which is how it is read from the database. */
function upsert(list: QuestionTopic[], topic: QuestionTopic): QuestionTopic[] {
  let low = 0;
  let high = list.length;
  while (low < high) {
    const middle = (low + high) >> 1;
    if (list[middle].id < topic.id) low = middle + 1;
    else high = middle;
  }
  const next = list.slice();
  next.splice(low, list[low]?.id === topic.id ? 1 : 0, topic);
  return next;
}

/** Slices the write didn't touch keep their identity, so what was derived from them stays valid. */
export function applyPatch(state: AppState, { topic, removedTopicId, deleted: _, ...slices }: StatePatch): AppState {
  const next = { ...state, ...slices };
  if (topic) next.questions = upsert(next.questions, topic);
  if (removedTopicId !== undefined) next.questions = next.questions.filter((t) => t.id !== removedTopicId);
  return next;
}
