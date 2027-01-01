import type en from '../../en-US/components/PlanOffer';

const pt: typeof en = {
  ready: (name) => `Você está no ritmo: ${name} já pode entrar no ciclo.`,
  activate: (name) => `Incluir ${name} no ciclo`,
  next: (name) => `Próxima da fila: ${name}.`,
  limit: (cap) => `Por enquanto, o plano comporta até ${cap} matérias ativas.`,
  exam: (days) => `A ${days} dias ou menos da prova, o plano não sugere novas matérias.`,
  reading: 'Ela é sugerida quando você terminar as aulas de outra matéria.',
  untracked: 'Ela é sugerida quando você terminar as aulas de uma matéria: informe abaixo quantas cada uma tem.',
  spacing: (days) => `Ela pode ser sugerida em ${days} ${days === 1 ? 'dia' : 'dias'}.`,
  pace: (needed, days, percent) => `Ela é sugerida quando você estudar ${needed}% do tempo planejado em ${days} dias; você está em ${percent}%.`,
  unstudied: (names, more, days) =>
    `Estude antes todas as matérias ativas. Sem estudo nos últimos ${days} dias: ${names}${more ? ` e mais ${more}` : ''}.`,
};

export default pt;
