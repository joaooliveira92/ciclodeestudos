import { type QuestionType } from '../../../db/types';

export default {
  done: 'Questions done',
  correct: 'Correct answers',
  type: 'Question type (optional)',
  types: { multiple_choice: 'Multiple choice', right_wrong: 'Right/wrong' } as Record<QuestionType, string>,
  note: 'Optional. With a topic, the session records its first study or the review due: no need to enter them again.',
};
