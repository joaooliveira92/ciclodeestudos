import type { BlockReason } from '../db/types';
import { common } from '../i18n/common';
import { messages } from '../i18n/locale';
import en from '../locales/en-US/components/BlockedNotice';
import pt from '../locales/pt-BR/components/BlockedNotice';

const msg = messages(en, pt);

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
