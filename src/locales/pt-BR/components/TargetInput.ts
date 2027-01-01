import type en from '../../en-US/components/TargetInput';

const pt: typeof en = {
  range: (min: number, max: number) => `Use um número inteiro de ${min} a ${max}, ou deixe em branco.`,
  hint: 'Meta de acerto. Em branco, vale a do nível acima.',
};

export default pt;
