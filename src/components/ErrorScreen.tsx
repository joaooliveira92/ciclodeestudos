import { useState } from 'preact/hooks';
import { common } from '../i18n/common';
import { messages } from '../i18n/locale';
import en from '../locales/en-US/components/ErrorScreen';
import pt from '../locales/pt-BR/components/ErrorScreen';

const msg = messages(en, pt);

interface Props {
  title: string;
  error: Error;
  /** Renders the failed part again, without a reload. */
  onRetry?: () => void;
}

export function ErrorScreen({ title, error, onRetry }: Props) {
  const [copied, setCopied] = useState<boolean | null>(null);
  // Nothing the student typed goes in: only the failure and where it happened.
  const report = [error.stack?.includes(error.message) ? error.stack : `${error.message}\n${error.stack ?? ''}`, location.hash, navigator.userAgent]
    .filter(Boolean)
    .join('\n');
  const copy = () =>
    Promise.resolve()
      .then(() => navigator.clipboard.writeText(report))
      .then(
        () => setCopied(true),
        () => setCopied(false),
      );

  return (
    <main class="shell py-10">
      <div class="panel mx-auto max-w-md space-y-4 p-6 text-center" role="alert">
        <h1 class="text-lg font-semibold">{title}</h1>
        <p class="break-words text-fg-2">{error.message}</p>
        <div class="flex flex-wrap justify-center gap-2">
          {onRetry && (
            <button type="button" class="btn-primary" onClick={onRetry}>
              {common.tryAgain}
            </button>
          )}
          <button type="button" class={onRetry ? 'btn' : 'btn-primary'} onClick={() => location.reload()}>
            {common.reload}
          </button>
          <button type="button" class="btn" onClick={copy}>
            {copied ? msg.copied : msg.copy}
          </button>
        </div>
        {/* Where the clipboard is refused, the text can still be selected by hand. */}
        {copied === false && (
          <pre class="max-h-48 overflow-auto rounded-md border border-line bg-canvas p-3 text-left text-xs whitespace-pre-wrap select-all">
            {report}
          </pre>
        )}
      </div>
    </main>
  );
}
