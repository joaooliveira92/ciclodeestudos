import type en from '../../en-US/domain/questions';

const pt: typeof en = {
  priorities: { high: 'Alta', medium: 'Média', low: 'Baixa' },
  study: 'Estudo',
  futureDate: (pass: string) => `${pass} já foi feito: a data não pode ser futura.`,
  outOfOrder: (later: string, earlier: string) => `Datas fora de ordem: ${later} ficaria antes de ${earlier}.`,
};

export default pt;
