import type en from '../../en-US/domain/mock';

const pt: typeof en = {
  title: 'Informe o título.',
  titleLength: (max: number) => `O título vai até ${max} caracteres.`,
  notesLength: (max: number) => `As anotações vão até ${max} caracteres.`,
  score: 'Informe a nota como um número.',
  integers: 'Use apenas números inteiros, a partir de zero.',
  atLeastOne: 'Cada total de exercícios precisa ser pelo menos 1.',
  tooManyCorrect: 'Os acertos não podem passar dos exercícios feitos.',
  repeated: 'Cada disciplina aparece uma vez só.',
  sumDone: 'As disciplinas somam mais exercícios que o simulado.',
  sumCorrect: 'As disciplinas somam mais acertos que o simulado.',
  sumWrong: 'As disciplinas somam mais erros que o simulado.',
};

export default pt;
