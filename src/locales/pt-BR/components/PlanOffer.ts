import type en from '../../en-US/components/PlanOffer';

const pt: typeof en = {
  ready: (names, count) => `Você está no ritmo: ${names} já ${count > 1 ? 'podem' : 'pode'} entrar no ciclo.`,
  activate: (name) => `Incluir ${name} no ciclo`,
  activateBatch: (count) => `Incluir ${count} matérias no ciclo`,
  next: (name) => `Próxima da fila: ${name}.`,
  core: (day) => `Os primeiros dias são para firmar o ritmo: novas matérias são sugeridas a partir do dia ${day}.`,
  exam: 'No pós-edital nenhuma matéria nova entra.',
  schedule: (day) => `O próximo lote é no dia ${day}.`,
  scheduleDone: 'Os lotes programados acabaram: inclua outras manualmente.',
  pace: (needed, days, percent) => `Ela é sugerida quando você estudar ${needed}% do tempo planejado em ${days} dias; você está em ${percent}%.`,
  unstudied: (names, more, days) =>
    `Estude antes todas as matérias ativas. Sem estudo nos últimos ${days} dias: ${names}${more ? ` e mais ${more}` : ''}.`,
};

export default pt;
