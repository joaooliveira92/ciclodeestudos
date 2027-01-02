import type en from '../../en-US/components/PlanOffer';

const pt: typeof en = {
  ready: (name) => `Você está no ritmo: ${name} já pode entrar no ciclo.`,
  activate: (name) => `Incluir ${name} no ciclo`,
  next: (name) => `Próxima da fila: ${name}.`,
  early: (day) => `Os primeiros dias são para firmar o ritmo: novas matérias são sugeridas a partir do dia ${day}.`,
  exam: 'No pós-edital nenhuma matéria nova entra.',
  spacing: (day) => `Ela é sugerida a partir do dia ${day}, para a última incluída se firmar.`,
  pace: (needed, days, percent) => `Ela é sugerida quando você estudar ${needed}% do tempo planejado em ${days} dias; você está em ${percent}%.`,
  unstudied: (names, more, days) =>
    `Estude antes todas as matérias ativas. Sem estudo nos últimos ${days} dias: ${names}${more ? ` e mais ${more}` : ''}.`,
};

export default pt;
