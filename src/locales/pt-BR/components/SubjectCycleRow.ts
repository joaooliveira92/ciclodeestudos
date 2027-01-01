import type en from '../../en-US/components/SubjectCycleRow';

const pt: typeof en = {
  noTime: 'Sem tempo calculado ainda',
  weightOf: (name: string, value: string) => `Peso de ${name}: ${value}x`,
  weight: 'Peso',
  adjust: 'Ajustar ênfase',
  emphasisOf: (name: string) => `Ênfase de ${name}`,
  emphasisInCycle: (name: string) => `Ênfase de ${name} no ciclo`,
  valueInCycle: (name: string) => `Valor da ênfase de ${name} no ciclo`,
  timerBusy: 'Cronômetro em uso',
  startTimer: 'Iniciar cronômetro',
  seeQuestions: 'Ver questões',
  seeStats: 'Ver estatísticas',
  emphasis: 'Ênfase',
  up: 'Mover para cima',
  down: 'Mover para baixo',
  actionsOf: (name: string) => `Ações de ${name}`,
  actions: 'Ações',
  noTopics: 'Nenhum assunto cadastrado ainda.',
  studied: 'Assuntos estudados',
  of: 'de',
  correct: 'Acertos',
  target: 'Meta de acerto',
  lateTopics: 'Assuntos com atraso',
  record: 'Registrar questões',
  topic: 'assunto',
  topics: 'assuntos',
  questions: 'questões',
  late: 'com atraso',
  accuracy: 'Acerto nas questões',
};

export default pt;
