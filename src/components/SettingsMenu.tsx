import { BookOpen, CalendarClock, Download, RotateCcw, Settings, Target, Upload } from 'lucide-preact';
import type { RefObject } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { useThumb } from '../state/useThumb';

interface Props {
  triggerRef: RefObject<HTMLButtonElement | null>;
  /** The pointer or focus reached the button: a good moment to fetch what the entries open. */
  onIntent: () => void;
  onSubjects: () => void;
  onReviewGaps: () => void;
  onAccuracyTarget: () => void;
  onExport: () => void;
  onImport: () => void;
  onReset: () => void;
}

const ITEM = 'flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-[13px] pointer-coarse:min-h-11';

/** A disclosure, like the "Execução" menu, so the first script needs no menu library. */
export function SettingsMenu({ triggerRef, onIntent, onSubjects, onReviewGaps, onAccuracyTarget, onExport, onImport, onReset }: Props) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const { ref: list, place } = useThumb<HTMLUListElement>();
  const mark = (target: EventTarget | null) => {
    list.current!.querySelector('[data-thumb]')?.removeAttribute('data-thumb');
    (target as HTMLElement | null)?.closest('button')?.setAttribute('data-thumb', '');
    place();
  };

  useEffect(() => {
    if (!open) return;
    mark(null);
    const onPointer = (e: PointerEvent) => {
      if (!root.current!.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (root.current!.contains(document.activeElement)) triggerRef.current!.focus();
      setOpen(false);
    };
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const choose = (action: () => void) => () => {
    // The chosen entry goes away with the menu; focus stays on the button meanwhile.
    triggerRef.current!.focus();
    setOpen(false);
    action();
  };

  return (
    <div
      ref={root}
      class="relative"
      onFocusOut={(e) => {
        if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget as Node)) setOpen(false);
      }}
    >
      <button
        ref={triggerRef}
        type="button"
        class="btn max-sm:w-8 max-sm:px-0"
        aria-expanded={open}
        aria-label="Configurações"
        data-tip={open ? undefined : 'settings-subjects settings-gaps settings-target settings-export settings-import settings-reset'}
        onClick={() => setOpen(!open)}
        onPointerEnter={onIntent}
        onFocus={onIntent}
      >
        <Settings size={14} aria-hidden="true" />
        <span class="max-sm:hidden">Configurações</span>
      </button>
      {(
        <ul
          ref={list}
          data-open={open || undefined}
          inert={!open}
          onPointerOver={(e) => mark(e.target)}
          onFocusIn={(e) => mark(e.target)}
          class="popup thumbed absolute! top-full right-0 z-30 mt-2 w-56 origin-top-right rounded-lg border border-line-strong bg-panel p-1"
        >
          <li>
            <button type="button" class={ITEM} data-cmd="settings-subjects" onClick={choose(onSubjects)}>
              <BookOpen size={14} aria-hidden="true" />
              Matérias e assuntos
            </button>
          </li>
          <li>
            <button type="button" class={ITEM} data-cmd="settings-gaps" onClick={choose(onReviewGaps)}>
              <CalendarClock size={14} aria-hidden="true" />
              Intervalos de revisão
            </button>
          </li>
          <li>
            <button type="button" class={ITEM} data-cmd="settings-target" onClick={choose(onAccuracyTarget)}>
              <Target size={14} aria-hidden="true" />
              Meta de acerto
            </button>
          </li>
          <li class="mt-1 border-t border-line pt-1">
            <button type="button" class={ITEM} data-cmd="settings-export" onClick={choose(onExport)}>
              <Download size={14} aria-hidden="true" />
              Exportar backup
            </button>
          </li>
          <li>
            <button type="button" class={ITEM} data-cmd="settings-import" onClick={choose(onImport)}>
              <Upload size={14} aria-hidden="true" />
              Restaurar backup
            </button>
          </li>
          <li class="mt-1 border-t border-line pt-1">
            <button type="button" class={`${ITEM} text-danger`} data-cmd="settings-reset" onClick={choose(onReset)}>
              <RotateCcw size={14} aria-hidden="true" />
              Restaurar padrões
            </button>
          </li>
        </ul>
      )}
    </div>
  );
}
