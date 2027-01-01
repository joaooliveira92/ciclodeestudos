import type en from '../../en-US/components/BlockedNotice';

const pt: typeof en = {
  locked_other_tab: {
    title: 'O app está aberto em outra aba',
    text: 'Só uma aba por vez pode salvar. Feche as outras abas e janelas do app e tente de novo.',
  },
  upgrade_failed: {
    title: 'Não foi possível atualizar seus dados',
    text: 'Eles continuam salvos neste navegador, sem alterações. Não limpe os dados do site. Tente de novo; se continuar, avise quem mantém o app.',
  },
  unsupported: {
    title: 'Não foi possível salvar neste navegador',
    text: 'O armazenamento local não abriu. Use uma janela normal (não anônima) de um navegador atualizado, em um endereço https ou localhost.',
  },
};

export default pt;
