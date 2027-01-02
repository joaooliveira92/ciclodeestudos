import type en from '../../en-US/components/PhaseCard';

const pt: typeof en = {
  phase: 'Fase de estudo',
  name: { pre: 'Pré-edital', post: 'Pós-edital' },
  about: {
    pre: 'Base de longo prazo: amplitude e retenção, com as matérias próximas umas das outras.',
    post: 'Reta final: mais tempo ao que falta cobrir e às matérias fracas, sem calendário de revisões.',
  },
  daysLeft: (days) => (days === 1 ? 'dia para a prova' : 'dias para a prova'),
  proposePost: (days) => `Falta${days === 1 ? '' : 'm'} ${days} ${days === 1 ? 'dia' : 'dias'} para a prova. Revise as mudanças do pós-edital antes de aplicá-las.`,
  proposePre: 'Não há data de prova à frente. Volte ao pré-edital.',
  farExam: (days, limit) => `A prova está a ${days} dias. A reta final do pós-edital é para menos de ${limit}.`,
  capped: (hours) => `O pré-edital planeja até ${hours} h por dia. As horas além disso não contam.`,
  taper: 'Revisão final: sem teoria nova. Revisões, caderno de erros e simulados.',
  taperAhead: (days) => `A revisão final, sem teoria nova, começa em ${days} ${days === 1 ? 'dia' : 'dias'}.`,
  mockDue: 'Marco: falta o simulado completo desta semana.',
  mockDone: 'Marco: o simulado desta semana está feito.',
  mocks: 'Simulados',
  switchTo: { pre: 'Voltar ao pré-edital…', post: 'Edital publicado: passar ao pós-edital…' },
  needsExam: 'O pós-edital precisa da data da prova.',
  setExam: 'Definir a data',
  switchTitle: { pre: 'Voltar ao pré-edital', post: 'Passar ao pós-edital' },
  switchText: {
    pre: 'Estas são as ênfases de antes da reta final. Desmarque uma matéria para manter a atual.',
    post: 'Nada muda até você confirmar. As ênfases exibidas vêm de pontos e peso; desmarque uma matéria para manter a dela. Os blocos também seguem o que falta cobrir e seu aproveitamento recente.',
  },
  confirm: { pre: 'Aplicar o pré-edital', post: 'Aplicar o pós-edital' },
  fixedBlocks: 'Blocos fixos dão o mesmo tempo a cada matéria, qualquer que seja a ênfase.',
  apply: (name) => `Alterar ${name}`,
  joining: (names: string) => `Deixadas para depois, e que entram no ciclo: ${names}.`,
  waiting: (names: string) => `Deixadas para depois, portanto sem tempo algum: ${names}.`,
  uncovered: (n: number) => (n === 1 ? '1 assunto ainda não coberto.' : `${n} assuntos ainda não cobertos.`),
  coverage: (needed: string, done: string) => `Cobri-los antes da revisão final exige ${needed} por semana; ultimamente você cobriu ${done} por semana.`,
  change: (before, after) => `${before} → ${after}`,
  minutes: (count) => `${count} min`,
};

export default pt;
