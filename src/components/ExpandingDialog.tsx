import type { ComponentChildren, RefObject } from 'preact';
import { useLayoutEffect, useRef } from 'preact/hooks';
import { Toaster } from './Toaster';

interface Props {
  /** Element the dialog grows out of and shrinks back into. */
  origin: RefObject<HTMLElement | null>;
  labelledBy: string;
  /** Turns true to start the closing transition. */
  closing: boolean;
  onRequestClose: () => void;
  onClosed: () => void;
  children: ComponentChildren;
}

const TIMING = { duration: 380, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' };

const boxOf = (rect: DOMRect) => ({
  top: `${rect.top}px`,
  left: `${rect.left}px`,
  width: `${rect.width}px`,
  height: `${rect.height}px`,
});

export function ExpandingDialog({ origin, labelledBy, closing, onRequestClose, onClosed, children }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Animates the dialog's own box, so its content reflows instead of being stretched.
  const morph = (opening: boolean) => {
    const dialog = ref.current!;
    const from = origin.current?.getBoundingClientRect();
    if (!from || reduced()) return null;
    const frames = [boxOf(from), boxOf(dialog.getBoundingClientRect())];
    const content = dialog.firstElementChild as HTMLElement;
    content.animate([{ opacity: 0 }, { opacity: 0, offset: 0.25 }, { opacity: 1 }], {
      ...TIMING,
      direction: opening ? 'normal' : 'reverse',
      fill: 'forwards',
    });
    return dialog.animate(opening ? frames : frames.reverse(), { ...TIMING, fill: opening ? 'none' : 'forwards' });
  };

  useLayoutEffect(() => {
    const dialog = ref.current!;
    const root = document.documentElement;
    dialog.showModal();
    root.style.overflow = 'hidden';
    morph(true);
    return () => {
      root.style.overflow = '';
      if (dialog.open) dialog.close();
    };
  }, []);

  useLayoutEffect(() => {
    if (!closing) return;
    const finish = () => {
      ref.current?.close();
      onClosed();
    };
    const animation = morph(false);
    if (animation) animation.onfinish = finish;
    else finish();
  }, [closing]);

  return (
    <dialog
      ref={ref}
      class="expanding-dialog"
      aria-labelledby={labelledBy}
      onCancel={(e) => {
        e.preventDefault();
        onRequestClose();
      }}
      // The browser may close it anyway (a second Esc); keep the state in step.
      onClose={() => !closing && onClosed()}
      onClick={(e) => e.target === e.currentTarget && onRequestClose()}
    >
      <div class="flex h-full min-h-0 flex-col">{children}</div>
      {/* Outside a modal dialog they would be covered and inert. */}
      <Toaster />
    </dialog>
  );
}
