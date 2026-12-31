import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { setConfirmHost, type Pending } from '../state/confirm';
import { common } from '../i18n/common';

/** A native modal dialog, so that it opens above the other ones and traps the focus. */
export function ConfirmDialog() {
  const [pending, setPending] = useState<Pending | null>(null);
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    setConfirmHost((next) =>
      setPending((current) => {
        current?.answer(false);
        return next;
      }),
    );
    return () => setConfirmHost(null);
  }, []);

  useLayoutEffect(() => {
    if (pending) ref.current!.showModal();
  }, [pending]);

  if (!pending) return null;
  const { title, description, confirmLabel, tone, answer } = pending;
  const respond = (yes: boolean) => {
    // Closing first gives the focus back to the button that asked.
    ref.current!.close();
    setPending(null);
    answer(yes);
  };

  return (
    <dialog
      ref={ref}
      class="confirm-dialog rounded-lg border border-line-strong bg-panel p-5"
      role="alertdialog"
      aria-labelledby="confirm-title"
      aria-describedby="confirm-description"
      onCancel={(e) => {
        e.preventDefault();
        respond(false);
      }}
    >
      <h2 id="confirm-title" class="text-base font-semibold">
        {title}
      </h2>
      <p id="confirm-description" class="mt-1 text-xs break-words text-fg-2">
        {description}
      </p>
      <div class="mt-5 flex justify-end gap-2">
        {/* First, so that the focus starts on the choice that changes nothing. */}
        <button type="button" class="btn" onClick={() => respond(false)}>
          {common.cancel}
        </button>
        <button
          type="button"
          class={tone === 'default' ? 'btn-primary' : 'btn border-danger! text-danger!'}
          onClick={() => respond(true)}
        >
          {confirmLabel}
        </button>
      </div>
    </dialog>
  );
}
