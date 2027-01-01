import type en from '../../../en-US/components/settings/TargetSection';

const pt: typeof en = {
  range: (min: number, max: number) => `Use um número inteiro de ${min} a ${max}.`,
  label: 'Meta de acerto em porcentagem',
  slider: 'Ajustar a meta de acerto',
  title: 'Sua meta geral',
  hint: 'Arraste, escolha um atalho ou digite o número.',
  shortcuts: 'Atalhos',
  meaning: (right: number) => `É o mesmo que acertar ${right} de cada 20 questões.`,
};

export default pt;
