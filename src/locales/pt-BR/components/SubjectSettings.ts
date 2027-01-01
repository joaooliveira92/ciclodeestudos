import type en from '../../en-US/components/SubjectSettings';

const pt: typeof en = {
  count: (n: number) => (n === 1 ? '1 assunto' : `${n} assuntos`),
  deleteQuestion: 'Excluir assunto?',
  deleteWarning: (name: string) => `“${name}” e todo o seu histórico serão apagados.`,
  topicsOf: (name: string) => `Assuntos de ${name}`,
  subjectTarget: 'Meta de acerto da disciplina',
  subjectTargetHint: 'Vale para os assuntos sem meta própria.',
  topicColumn: 'Assunto',
  targetColumn: 'Meta',
  targetOf: (name: string) => `Meta de acerto de ${name}`,
  emptyTitle: 'Nenhum assunto ainda',
  emptyText: 'Cadastre os tópicos do edital desta disciplina para acompanhar as questões de cada um.',
  topicName: (name: string) => `Nome do assunto ${name}`,
  topicTarget: (name: string) => `Meta de acerto do assunto ${name}`,
  removeTopic: (name: string) => `Remover assunto ${name}`,
  suggestions: 'Sugestões de assuntos',
  suggestionsHint: 'Tópicos comuns em editais. Confira com o edital da sua prova.',
  addSuggestion: (name: string) => `Adicionar o assunto ${name}`,
  addAll: 'Adicionar todos',
  newTopicOf: (name: string) => `Novo assunto de ${name}`,
  newTopic: 'Novo assunto',
  addSubject: 'Adicionar disciplina',
  subjects: 'Disciplinas',
  noneTitle: 'Nenhuma disciplina ainda',
  noneText: 'Adicione uma disciplina para cadastrar os assuntos dela.',
};

export default pt;
