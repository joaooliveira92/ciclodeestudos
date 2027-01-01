import { Button } from '@/components/ui/button';
import { messages } from '../../i18n/locale';

const msg = messages(
  { unsaved: 'Alterações não salvas', clean: 'Nada a salvar', discard: 'Descartar' },
  { unsaved: 'Unsaved changes', clean: 'Nothing to save', discard: 'Discard' },
);

/** The foot of a form that is saved on request: says whether there is anything to save, and stays in reach. */
export function SaveBar({ dirty, onDiscard, label }: { dirty: boolean; onDiscard: () => void; label: string }) {
  return (
    <div class="sticky -bottom-4 z-10 -mb-4 mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-line bg-panel py-3">
      <p class={`flex items-center gap-2 text-xs ${dirty ? 'text-warn' : 'text-fg-3'}`}>
        <span class={`size-1.5 rounded-full ${dirty ? 'bg-warn' : 'bg-line-strong'}`} aria-hidden="true" />
        {dirty ? msg.unsaved : msg.clean}
      </p>
      <div class="ml-auto flex gap-2">
        {dirty && (
          <Button variant="ghost" className="pointer-coarse:min-h-11" onClick={onDiscard}>
            {msg.discard}
          </Button>
        )}
        <Button type="submit" className="px-4 pointer-coarse:min-h-11">
          {label}
        </Button>
      </div>
    </div>
  );
}
