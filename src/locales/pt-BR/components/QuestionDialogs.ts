import type en from '../../en-US/components/QuestionDialogs';

const pt: typeof en = {
  priority: 'Prioridade',
  studyDate: 'Data do estudo',
  target: 'Meta de acerto (%)',
  priorityTarget: (n: number) => `Meta pela prioridade: ${n} questões.`,
  add: 'Novo assunto',
  edit: 'Editar assunto',
  noSubject: 'Nenhuma disciplina encontrada',
};

export default pt;
