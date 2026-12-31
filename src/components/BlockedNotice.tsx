import type { BlockReason } from '../db/types';

const REASONS: Record<BlockReason, { title: string; text: string }> = {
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

/** Takes the whole page, so that nothing can be typed that a reload would discard. */
export function BlockedNotice({ reason }: { reason: BlockReason }) {
  const { title, text } = REASONS[reason];
  return (
    <main class="shell py-10">
      <div class="panel mx-auto max-w-md space-y-4 p-6 text-center" role="alert">
        <h1 class="text-lg font-semibold">{title}</h1>
        <p class="text-fg-2">{text}</p>
        <button type="button" class="btn-primary" onClick={() => location.reload()}>
          Tentar de novo
        </button>
      </div>
    </main>
  );
}
