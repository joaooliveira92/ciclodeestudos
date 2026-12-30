import { X } from 'lucide-preact';
import { useEffect, useLayoutEffect, useState } from 'preact/hooks';
import { addHost, dismiss, hold, subscribe, toastsFor } from '../state/toast';

export function Toaster() {
  const [host] = useState(() => Symbol());
  const [, setVersion] = useState(0);
  useLayoutEffect(() => subscribe(() => setVersion((v) => v + 1)), []);
  useEffect(() => addHost(host), []);

  return (
    <section
      class="toaster"
      aria-label="Notificações"
      aria-live="polite"
      onPointerEnter={() => hold(true)}
      onPointerLeave={() => hold(false)}
      onFocusIn={() => hold(true)}
      onFocusOut={() => hold(false)}
    >
      {toastsFor(host).map(({ id, title, description, tone, action }) => (
        <div
          key={id}
          class={`toast flex items-start gap-3 rounded-lg border bg-panel p-3 shadow-lg ${tone === 'error' ? 'border-danger' : 'border-line-strong'}`}
          role={tone === 'error' ? 'alert' : undefined}
        >
          <div class="min-w-0 flex-1 self-center break-words">
            <p class={`text-[13px] font-medium ${tone === 'error' ? 'text-danger' : ''}`}>{title}</p>
            {description && <p class="mt-0.5 text-xs text-fg-2">{description}</p>}
          </div>
          {action && (
            <button
              type="button"
              class="btn shrink-0 text-fg!"
              onClick={() => {
                dismiss(id);
                action.run();
              }}
            >
              {action.label}
            </button>
          )}
          <button type="button" class="btn w-8 shrink-0 px-0!" aria-label="Dispensar aviso" title="Dispensar aviso" onClick={() => dismiss(id)}>
            <X size={14} aria-hidden="true" />
          </button>
        </div>
      ))}
    </section>
  );
}
