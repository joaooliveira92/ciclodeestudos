export default {
  integers: 'Use whole numbers only, zero or more.',
  pages: (max: number) => `Pages read must be from 0 to ${max}.`,
  missingTotal: 'The number of questions done is missing.',
  missingCorrect: 'The number of correct answers is missing.',
  tooManyCorrect: 'Correct answers can’t exceed the questions done.',
};
