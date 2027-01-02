import type en from '../../en-US/components/MainNav';

const pt: typeof en = {
  calendar: 'Calendário',
  history: 'Histórico',
  tracking: 'Acompanhamento',
  annual: 'Visão anual',
  resume: 'Retomada e avanço',
  today: 'Hoje',
  cycle: 'Ciclo Pré',
  availability: 'Disponibilidade semanal',
  length: 'Duração do Ciclo',
  questions: 'Questões',
  questionControl: 'Controle de Questões',
  topics: 'Assuntos',
  stats: 'Estatísticas',
  mocks: 'Simulados',
  activities: 'Atividades',
  progress: 'Progresso',
  catalog: 'Catálogo',
  catalogName: 'Áreas, Disciplinas e Tópicos',
  mainNav: 'Navegação principal',
  pagesOf: (section: string) => `Páginas de ${section}`,
};

export default pt;
