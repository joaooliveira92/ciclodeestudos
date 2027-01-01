export default {
  range: (min: number, max: number) => `Use a whole number from ${min} to ${max}.`,
  label: 'Accuracy target in percent',
  slider: 'Adjust the accuracy target',
  title: 'Your overall target',
  hint: 'Drag, pick a shortcut or type the number.',
  shortcuts: 'Shortcuts',
  meaning: (right: number) => `That is ${right} correct out of every 20 questions.`,
};
