import type en from '../../en-US/components/RoundScorecard';

const pt: typeof en = {
  target: (n: number) => `meta ${n}%`,
  less: (what: string) => `Menos ${what}`,
  more: (what: string) => `Mais ${what}`,
  ask: 'Quantas você acertou?',
  perfect: 'Gabaritou!',
  reached: 'Meta batida',
  missing: (n: number) => `${n === 1 ? 'Falta 1 acerto' : `Faltam ${n} acertos`} para a meta`,
  same: (pass: string) => `Igual ao ${pass}`,
  done: 'Feitas',
  doneLabel: 'questões feitas',
  right: 'Certas',
  rightLabel: 'acertos',
  rightCount: (n: number) => `${n} certas`,
  wrongCount: (n: number) => `${n} erradas`,
  keys: '↑ ↓ ajustam · Enter salva · Esc descarta',
};

export default pt;
