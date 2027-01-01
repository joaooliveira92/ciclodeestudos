import type en from '../../en-US/components/SubjectTopicFields';

const pt: typeof en = {
  newSubject: '+ Nova disciplina…',
  editSubject: 'Editar disciplina…',
  topicOptional: 'Assunto (opcional)',
  newTopic: '+ Novo assunto…',
  editTopic: 'Editar assunto…',
  title: (edit: boolean, what: 'subject' | 'topic'): string =>
    what === 'subject' ? (edit ? 'Editar disciplina' : 'Nova disciplina') : edit ? 'Editar assunto' : 'Novo assunto',
  enterName: 'Informe o nome.',
  name: 'Nome',
};

export default pt;
