import { Dialog } from '@base-ui/react/dialog';
import { X } from 'lucide-preact';
import type { ComponentChildren } from 'preact';
import { common } from '../i18n/common';

interface Props {
  open: boolean;
  onClose: () => void;
  title: string;
  /** A quiet line above the title. */
  eyebrow?: string;
  description?: string;
  /** Wider or roomier than usual. It has to beat `.modal-popup`, so its sizes need `!`. */
  class?: string;
  children: ComponentChildren;
}

/** Composed like shadcn/ui's Dialog, on the same Base UI primitive. */
export function Modal({ open, onClose, title, eyebrow, description, class: className = 'p-5', children }: Props) {
  return (
    <Dialog.Root open={open} onOpenChange={(next) => !next && onClose()}>
      <Dialog.Portal>
        <Dialog.Backdrop className="modal-backdrop" />
        <Dialog.Popup className={`modal-popup rounded-lg border border-line-strong bg-panel ${className}`}>
          <div class="flex items-start justify-between gap-3">
            <div class="min-w-0">
              {eyebrow && <p class="text-xs text-fg-3">{eyebrow}</p>}
              <Dialog.Title className="text-base font-semibold">{title}</Dialog.Title>
              {description && <Dialog.Description className="mt-1 text-xs break-words text-fg-2">{description}</Dialog.Description>}
            </div>
            <Dialog.Close className="btn w-8 shrink-0 border-transparent! px-0! focus-visible:bg-fg/8 enabled:hover:bg-fg/8!" aria-label={common.close} title={common.close}>
              <X size={14} aria-hidden="true" />
            </Dialog.Close>
          </div>
          {children}
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
