import type en from '../../en-US/db/repository';

const pt: typeof en = {
  badPhase: 'A fase de estudo não é válida.',
  phaseNeedsExam: 'Defina a data da prova, de hoje em diante, antes de passar ao pós-edital.',
  badGaps: 'Intervalos de revisão inválidos.',
  badPlanDate: 'Data inválida para o plano de estudos.',
  overCap: (cap: number) => `Por enquanto, o plano comporta até ${cap} matérias ativas.`,
  badScheduling: 'Duração de bloco inválida.',
  badTarget: 'Meta de acerto inválida.',
  badOnboarding: 'Confira os dados do perfil e da rotina.',
  cursorMoved: 'A posição no ciclo já mudou: não dá mais para desfazer.',
  studiedBelow: (minutes: number) => `As atividades desta disciplina já somam ${minutes} min. Exclua uma atividade para diminuir o total.`,
  missingResult: 'Informe o total de questões e o número de acertos.',
  integers: 'Use apenas números inteiros, a partir de zero.',
  tooManyCorrect: 'Os acertos não podem passar do total de questões.',
  activityDate: 'Informe a data da atividade.',
  startTime: 'Informe o horário de início.',
  duration: (max: number) => `O tempo vai de 1 a ${max} minutos.`,
  notesLength: (max: number) => `As anotações vão até ${max} caracteres.`,
  foreignTopic: 'O assunto não é desta disciplina.',
  badPauses: 'Pausas inválidas.',
  pages: (max: number) => `As páginas lidas vão de 0 a ${max}.`,
  goneActivity: 'Esta atividade não existe mais.',
  mockDate: 'Informe a data do simulado.',
  goneMock: 'Este simulado não existe mais.',
  goneSubject: 'A disciplina desta atividade não existe mais.',
  notABackup: 'O arquivo não é um backup do Ciclo Pré.',
  badBackup: 'O backup tem dados inválidos. Nada foi alterado.',
  newerBackup: 'O backup foi feito por uma versão mais nova do app. Recarregue a página e tente de novo.',
};

export default pt;
