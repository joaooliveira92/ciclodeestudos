import { X } from 'lucide-preact';
import { useLayoutEffect, useRef } from 'preact/hooks';
import { COMMANDS, GROUP_TITLES, GROUPS } from '../keys/keymap';
import type { View } from '../state/useView';
import { Keys } from './Keys';
import { common } from '../i18n/common';
import { messages } from '../i18n/locale';

const msg = messages(
  {
    title: 'Atalhos de teclado',
    vim: 'No estilo do Vim. Aperte',
    or: 'ou',
    toClose: 'para fechar.',
    here: 'nesta página',
  },
  {
    title: 'Keyboard shortcuts',
    vim: 'Vim style. Press',
    or: 'or',
    toClose: 'to close.',
    here: 'on this page',
  },
);

/** A native modal dialog, so that `?` opens it over any other one. */
export function ShortcutsHelp({ view, onClose }: { view: View; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);

  useLayoutEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <dialog
      ref={ref}
      class="shortcuts-dialog rounded-lg border border-line-strong bg-panel"
      aria-labelledby="shortcuts-title"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => e.target === e.currentTarget && onClose()}
      // Esc is this dialog's alone: nothing under it closes with it.
      onKeyDown={(e) => e.key === 'Escape' && e.stopPropagation()}
    >
      <div class="p-5">
        <div class="flex items-start justify-between gap-3">
          <div>
            <h2 id="shortcuts-title" class="text-base font-semibold">
              {msg.title}
            </h2>
            <p class="mt-1 text-xs text-fg-2">
              {msg.vim} <kbd class="kbd">?</kbd> {msg.or} <kbd class="kbd">Esc</kbd> {msg.toClose}
            </p>
          </div>
          <button type="button" class="btn w-8 shrink-0 px-0!" aria-label={common.close} onClick={onClose}>
            <X size={14} aria-hidden="true" />
          </button>
        </div>
        <div class="mt-4 gap-6 sm:columns-2 lg:columns-3">
          {GROUPS.map((group) => {
            const commands = COMMANDS.filter((c) => c.group === group);
            const here = commands.some((c) => c.views?.includes(view));
            return (
              <section key={group} class="mb-5 break-inside-avoid">
                <h3 class="mb-2 text-[11px] font-medium tracking-wider text-fg-3 uppercase">
                  {GROUP_TITLES[group]}
                  {here && <span class="ml-2 text-ok">{msg.here}</span>}
                </h3>
                <dl class="space-y-1">
                  {commands.map((c) => (
                    <div key={c.id} class="flex items-baseline justify-between gap-3 text-[13px]">
                      <dt class="text-fg-2">{c.label}</dt>
                      <dd class="shrink-0">
                        <Keys id={c.id} />
                      </dd>
                    </div>
                  ))}
                </dl>
              </section>
            );
          })}
        </div>
      </div>
    </dialog>
  );
}
