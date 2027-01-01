import type en from '../../en-US/domain/activity';

const pt: typeof en = {
  totals: (count: string, focus: string, pauses: string, efficiency: string) =>
    `${count} · Tempo de foco: ${focus} · Pausas: ${pauses} · Eficiência: ${efficiency}`,
  count: (n: number) => (n === 1 ? '1 atividade' : `${n} atividades`),
};

export default pt;
