import type en from '../../en-US/components/ActivityForms';

const pt: typeof en = {
  startTime: 'Informe o horário de início.',
  minutes: (max: number) => `Informe o tempo em minutos, de 1 a ${max}.`,
  future: 'A atividade não pode estar no futuro.',
  start: 'Início',
  focus: 'Tempo de foco (min)',
  focusNote: 'Desconte pausas e distrações: registre só o tempo de estudo de qualidade.',
  registered: 'Atividade registrada',
  updateResume: 'Atualizar “Onde continuar”',
  resumeFromHere: 'Continuar o ciclo a partir desta disciplina',
  activities: 'Atividades',
  mode: 'Modo',
  manual: 'Manual',
  timer: 'Cronômetro',
  busy: 'Há uma sessão no cronômetro, na barra no rodapé. Salve ou descarte antes de iniciar outra.',
  howTimer: 'O tempo é contado na barra no rodapé. Pause nas interrupções e salve ao terminar.',
  register: 'Registrar',
  startTimer: 'Iniciar cronômetro',
  notFound: 'Atividade não encontrada',
  see: 'Ver atividades',
  maybeDeleted: 'Ela pode ter sido excluída.',
  saved: 'Atividade salva',
  timed: 'Cronometrada',
  editTitle: 'Editar atividade',
};

export default pt;
