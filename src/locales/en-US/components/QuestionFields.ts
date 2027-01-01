import { type QuestionType } from '../../../db/types';

export default {
  done: 'Questions done',
  correct: 'Correct answers',
  type: 'Question type (optional)',
  types: { multiple_choice: 'Multiple choice', right_wrong: 'Right/wrong' } as Record<QuestionType, string>,
  note: 'Optional. Don’t repeat what you already recorded in the Question Tracker: it would count twice.',
};
