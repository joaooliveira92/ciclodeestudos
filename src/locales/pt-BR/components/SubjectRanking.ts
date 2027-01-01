import type en from '../../en-US/components/SubjectRanking';

const pt: typeof en = {
  columns: ['Disciplina', 'Assuntos', 'Estudados', 'Com atraso', 'Feitas', 'Acertos'],
  noQuestions: 'Sem questões',
  bySubject: 'Por disciplina',
  worstFirst: 'Do pior para o melhor acerto',
  bestFirst: 'Do melhor para o pior acerto',
  accuracy: '% de acerto',
  noTopicsYet: 'Nenhum assunto cadastrado. ',
  openOf: (name: string) => `Abrir questões de ${name}`,
  open: 'Abrir no Controle de Questões →',
};

export default pt;
