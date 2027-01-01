import type en from '../../en-US/components/ActivityHistory';

const pt: typeof en = {
  filters: 'Filtros',
  allTopics: 'Todos',
  from: 'De',
  to: 'Até',
  activities: 'Atividades',
  title: 'Histórico',
  inverted: 'A data inicial é depois da final.',
  on: (date: string) => `Atividades de ${date}`,
};

export default pt;
