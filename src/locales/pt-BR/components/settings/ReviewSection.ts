import type en from '../../../en-US/components/settings/ReviewSection';

const pt: typeof en = {
  paused: 'Estes intervalos valem só no pré-edital. Depois do edital, nenhuma revisão vence.',
  range: (max: number) => `Use números inteiros de dias, de 1 a ${max}.`,
  daysUntil: (pass: string) => `Dias até ${pass}`,
  days: 'dias',
  remove: (pass: string) => `Remover ${pass}`,
  less: (pass: string) => `Um dia a menos em ${pass}`,
  more: (pass: string) => `Um dia a mais em ${pass}`,
  add: 'Adicionar revisão',
  timeline: 'Sua linha do tempo',
  timelineHint: 'Dias contados do estudo de um assunto.',
  day: (n: number) => `dia ${n}`,
  schedule: 'Revisões',
  scheduleHint: 'Cada intervalo conta a partir da passagem anterior.',
  after: (pass: string) => `depois de ${pass}`,
  presets: 'Modelos',
  preset: { default: 'Padrão', intense: 'Intensivo', spaced: 'Espaçado' },
  note: 'Ao salvar, as revisões pendentes mudam de data. Resultados já registrados e datas escolhidas à mão continuam.',
};

export default pt;
