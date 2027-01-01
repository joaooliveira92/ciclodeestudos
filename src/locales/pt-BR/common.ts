import type en from '../en-US/common';

const pt: typeof en = {
  add: 'Adicionar',
  cancel: 'Cancelar',
  close: 'Fechar',
  date: 'Data',
  delete: 'Excluir',
  edit: 'Editar',
  remove: 'Remover',
  replace: 'Substituir',
  save: 'Salvar',
  subject: 'Disciplina',
  topic: 'Assunto',
  all: 'Todas',
  noName: 'Sem nome',
  noSubject: 'Sem disciplina',
  noTopic: 'Sem assunto',
  chooseSubject: 'Escolha a disciplina',
  chooseSubjectError: 'Escolha a disciplina.',
  enterTopic: 'Informe o assunto.',
  registerActivity: 'Registrar atividade',
  reload: 'Recarregar',
  tryAgain: 'Tentar de novo',
  goToCycle: 'Ir para o Ciclo Pré',
  cycleName: 'Ciclo Pré',
  notesOptional: 'Anotações (opcional)',
  noNameLower: 'sem nome',
  nameTaken: (name: string) => `Já existe uma disciplina chamada “${name}”.`,
  topicTaken: (subject: string, name: string) => `${subject} já tem o assunto “${name}”.`,
};

export default pt;
