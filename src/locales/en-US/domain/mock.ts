export default {
  title: 'Enter a title.',
  titleLength: (max: number) => `The title can have up to ${max} characters.`,
  notesLength: (max: number) => `Notes can have up to ${max} characters.`,
  score: 'Enter the score as a number.',
  integers: 'Use whole numbers only, zero or more.',
  atLeastOne: 'Each number of questions must be at least 1.',
  tooManyCorrect: 'Correct answers can’t exceed the questions done.',
  repeated: 'Each subject appears only once.',
  sumDone: 'The subjects add up to more questions than the mock exam.',
  sumCorrect: 'The subjects add up to more correct answers than the mock exam.',
  sumWrong: 'The subjects add up to more wrong answers than the mock exam.',
};
