export default {
  columns: ['Subject', 'Topics', 'Studied', 'Late', 'Done', 'Correct'],
  noQuestions: 'No questions',
  bySubject: 'By subject',
  worstFirst: 'From worst to best accuracy',
  bestFirst: 'From best to worst accuracy',
  accuracy: '% correct',
  noTopicsYet: 'No topics registered. ',
  openOf: (name: string) => `Open the questions of ${name}`,
  open: 'Open in the Question Tracker →',
};
