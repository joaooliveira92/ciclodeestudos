import type { BlockReason } from '../db/types';
import { common } from '../i18n/common';
import { messages } from '../i18n/locale';

const msg = messages(
  {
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
  },
  {
    locked_other_tab: {
      title: 'The app is open in another tab',
      text: 'Only one tab can save at a time. Close the app’s other tabs and windows and try again.',
    },
    upgrade_failed: {
      title: 'Your data could not be upgraded',
      text: 'It is still saved in this browser, unchanged. Don’t clear the site’s data. Try again; if it keeps happening, tell whoever maintains the app.',
    },
    unsupported: {
      title: 'This browser can’t save your data',
      text: 'Local storage did not open. Use a normal (not private) window of an up-to-date browser, at an https or localhost address.',
    },
  },
);

/** Takes the whole page, so that nothing can be typed that a reload would discard. */
export function BlockedNotice({ reason }: { reason: BlockReason }) {
  const { title, text } = msg[reason];
  return (
    <main class="shell py-10">
      <div class="panel mx-auto max-w-md space-y-4 p-6 text-center" role="alert">
        <h1 class="text-lg font-semibold">{title}</h1>
        <p class="text-fg-2">{text}</p>
        <button type="button" class="btn-primary" onClick={() => location.reload()}>
          {common.tryAgain}
        </button>
      </div>
    </main>
  );
}
