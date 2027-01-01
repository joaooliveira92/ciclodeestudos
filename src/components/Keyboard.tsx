import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { COMMANDS, commandById, keyName, match, matchMenu, PAGE_ORDER, type Command } from '../keys/keymap';
import { all, currentRow, focusables, focusRow, moveInRow, moveRow, overlay, typing } from '../keys/dom';
import { showHints } from '../keys/hints';
import { send } from '../keys/row';
import { openSettings } from '../state/settings';
import { useView, type View } from '../state/useView';
import { Keys } from './Keys';
import { ShortcutsHelp } from './ShortcutsHelp';

/** A half-typed sequence is forgotten after this long. */
const PENDING_MS = 3000;

const click = (selector: string) => {
  // The one on screen; failing that, an entry of a closed menu, which can still be clicked.
  const target = all(selector)[0] ?? document.querySelector<HTMLElement>(selector);
  target?.click();
  return !!target;
};

const scroll = (by: number) => window.scrollBy({ top: by, behavior: 'instant' });

/** Gives Base UI's menus and lists the arrow they understand. */
const arrow = (key: 'ArrowDown' | 'ArrowUp') => document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));

function run({ id }: Command, count: number, view: View) {
  if (id.startsWith('go-')) location.hash = id.slice(3);
  else if (id === 'profile') openSettings('profile');
  else if (id === 'settings-subjects') openSettings('subjects');
  else if (id === 'settings-gaps') openSettings('reviews');
  else if (id === 'settings-target') openSettings('target');
  else if (id === 'settings-export' || id === 'settings-import' || id === 'settings-reset') openSettings('data', id);
  else if (id === 'next-page' || id === 'prev-page') {
    const at = Math.max(0, PAGE_ORDER.indexOf(view));
    location.hash = PAGE_ORDER[(at + (id === 'next-page' ? 1 : PAGE_ORDER.length - 1)) % PAGE_ORDER.length];
  } else if (id === 'down' || id === 'up') {
    const step = id === 'down' ? count : -count;
    if (!moveRow(step)) scroll(step * 80);
  } else if (id === 'left' || id === 'right') moveInRow(id === 'right' ? count : -count);
  else if (id === 'top' || id === 'bottom') {
    const row = all('[data-row]').at(id === 'top' ? 0 : -1);
    if (row) focusRow(row);
    scroll(id === 'top' ? -document.documentElement.scrollHeight : document.documentElement.scrollHeight);
  } else if (id === 'half-down') scroll(innerHeight / 2);
  else if (id === 'half-up') scroll(-innerHeight / 2);
  else if (id === 'back') history.back();
  else if (id === 'forward') history.forward();
  else if (id === 'hints') showHints();
  else if (id === 'insert') {
    const scope = currentRow() ?? document.querySelector('main')!;
    focusables(scope).find(typing)?.focus();
  } else if (id === 'open') {
    const row = currentRow();
    if (!row) return;
    // The row can be the control itself, as a subject's node in the circle is.
    const target = row.matches('button') ? row : (row.querySelector<HTMLElement>('[data-primary]') ?? focusables(row)[0]);
    target?.focus();
    if (target && !typing(target)) target.click();
  } else if (id === 'row-record') currentRow()?.querySelector<HTMLElement>('[data-next-round]')?.click();
  else if (id === 'row-menu') currentRow()?.querySelector<HTMLElement>('[data-row-menu]')?.click();
  else if (id.startsWith('row-') || id === 'filter-clear' || id === 'week-clear') send(id, currentRow());
  else if (id === 'filter') all('[data-cmd~=filter]')[0]?.focus();
  else if (id === 'prev-subject' || id === 'next-subject') {
    const chips = all('[data-subjects] button');
    const at = chips.findIndex((chip) => chip.getAttribute('aria-pressed') === 'true');
    chips[(at + (id === 'next-subject' ? 1 : chips.length - 1)) % chips.length]?.click();
  } else if (id === 'timer') {
    // With nothing chosen there is nothing to start: go and choose.
    if (!click('[data-cmd~=timer]:not(:disabled)')) focusables(document.querySelector('.timer-bar')!)[0]?.focus();
  } else click(`[data-cmd~="${id}"]:not(:disabled)`);
}

interface Tip {
  /** The element it describes. */
  anchor: HTMLElement;
  ids: string[];
}

/** The keys of the control, or of the row, under the pointer or the focus. */
function tipFor(target: EventTarget | null, view: View): Tip | null {
  // No keys on a touch screen: closing a dialog gives its button a visible focus there too, and the
  // tip would sit over the timer. Asked each time, as a tablet can gain or lose a mouse.
  if (!(target instanceof Element) || matchMedia('(pointer: coarse)').matches) return null;
  // `data-cmd` is what a command clicks; `data-tip` only names the commands behind a menu or a group.
  const control = target.closest<HTMLElement>('[data-cmd], [data-tip]');
  if (control) return { anchor: control, ids: (control.dataset.cmd ?? control.dataset.tip)!.split(' ') };
  if (!target.matches('[data-row]')) return null;
  const own = COMMANDS.filter((c) => c.group === 'row' && c.views?.includes(view) && ((view !== 'cycle' && view !== 'length') || (target as HTMLElement).dataset.row === 'subject'));
  return { anchor: target as HTMLElement, ids: ['open', ...own.map((c) => c.id)] };
}

function KeyTip({ tip }: { tip: Tip }) {
  const ref = useRef<HTMLDivElement>(null);

  // Above the element, or below when there is no room; always inside the window.
  useLayoutEffect(() => {
    const box = ref.current!;
    // The top layer, over dialogs too.
    box.showPopover();
    const at = tip.anchor.getBoundingClientRect();
    const above = at.top - box.offsetHeight - 6;
    box.style.top = `${above >= 4 ? above : Math.min(at.bottom + 6, innerHeight - box.offsetHeight - 4)}px`;
    box.style.left = `${Math.max(4, Math.min(at.left + (at.width - box.offsetWidth) / 2, innerWidth - box.offsetWidth - 4))}px`;
  }, [tip]);

  return (
    <div ref={ref} popover="manual" class="keytip" role="tooltip">
      {tip.ids.map((id) => (
        <p key={id} class="flex items-center justify-between gap-3">
          <span>{commandById(id)!.label}</span>
          <Keys id={id} />
        </p>
      ))}
    </div>
  );
}

/** Vim-style keys for the whole app, the tooltips that teach them and the panel that lists them. */
export function Keyboard() {
  const { view } = useView();
  const [help, setHelp] = useState(false);
  const [tip, setTip] = useState<Tip | null>(null);
  const [pending, setPending] = useState<{ typed: string[]; next: Command[] } | null>(null);
  const typed = useRef<string[]>([]);
  const count = useRef('');
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    const forget = () => {
      clearTimeout(timer.current);
      typed.current = [];
      count.current = '';
      setPending(null);
    };

    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.isComposing || e.metaKey || e.altKey || e.key === 'Shift' || e.key === 'Control') return;
      setTip(null);
      const key = e.ctrlKey ? `Ctrl+${e.key.toLowerCase()}` : e.key;

      if (typing(e.target)) return;

      if (key === '?') {
        e.preventDefault();
        forget();
        setHelp((open) => !open);
        return;
      }

      const over = overlay();
      if (over) {
        if ((key === 'j' || key === 'k') && over.matches('[role=menu], [role=listbox]')) {
          e.preventDefault();
          arrow(key === 'j' ? 'ArrowDown' : 'ArrowUp');
        } else if (key === 'f' && !over.matches('.shortcuts-dialog')) {
          e.preventDefault();
          showHints();
        }
        return;
      }

      // A button or link keeps its own Enter; on a row itself it opens the row.
      if (key === 'Enter' && !(e.target as Element).matches('[data-row]')) return;
      if (typed.current.length === 0 && /^[0-9]$/.test(key) && (count.current || key !== '0')) {
        count.current += key;
        return;
      }

      let keys = [...typed.current, key];
      let found = match(keys, view);
      // A key that fits nothing after the others starts over.
      if (!found.command && found.next.length === 0 && keys.length > 1) found = match((keys = [key]), view);
      clearTimeout(timer.current);

      if (found.command) {
        e.preventDefault();
        const times = Math.min(999, Number(count.current || 1));
        forget();
        run(found.command, times, view);
      } else if (found.next.length > 0) {
        e.preventDefault();
        typed.current = keys;
        setPending({ typed: keys, next: found.next });
        timer.current = setTimeout(forget, PENDING_MS);
      } else forget();
    };

    // Back to normal mode. Seen on the way down, as a tooltip can keep Esc from coming back up and marks
    // it as used; acted on afterwards, so that a field first drops what was being typed.
    const onEscape = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      forget();
      const active = document.activeElement as HTMLElement | null;
      // Inside a dialog, Esc stays the dialog's.
      if (!active || overlay() || !(typing(active) || active.closest('[data-row]'))) return;
      setTimeout(() => active.blur());
    };

    let shown: ReturnType<typeof setTimeout>;
    const hide = () => {
      clearTimeout(shown);
      setTip(null);
    };
    const onPointer = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      hide();
      const next = tipFor(e.target, view);
      if (next) shown = setTimeout(() => setTip(next), 350);
    };
    const onFocus = (e: FocusEvent) => {
      hide();
      // Only for focus that came from the keyboard.
      if ((e.target as Element).matches(':focus-visible')) setTip(tipFor(e.target, view));
    };

    addEventListener('keydown', onKey);
    addEventListener('keydown', onEscape, true);
    addEventListener('pointerover', onPointer);
    addEventListener('pointerdown', hide, true);
    addEventListener('focusin', onFocus);
    addEventListener('focusout', hide);
    addEventListener('scroll', hide, true);
    addEventListener('hashchange', hide);
    return () => {
      forget();
      hide();
      removeEventListener('keydown', onKey);
      removeEventListener('keydown', onEscape, true);
      removeEventListener('pointerover', onPointer);
      removeEventListener('pointerdown', hide, true);
      removeEventListener('focusin', onFocus);
      removeEventListener('focusout', hide);
      removeEventListener('scroll', hide, true);
      removeEventListener('hashchange', hide);
    };
  }, [view]);

  // Inside an open menu, the keys written beside its entries. Seen on the way down, before the menu's
  // own search by first letter.
  useEffect(() => {
    let typed: string[] = [];
    let timer: ReturnType<typeof setTimeout>;
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.key === 'Shift' || document.querySelector('.hint-layer')) return;
      const menu = overlay();
      if (!menu?.matches('[role=menu]')) return;
      const entries = all('[data-menu-cmd]:not([data-disabled])', menu);
      const ids = entries.map((entry) => entry.dataset.menuCmd!);
      let found = matchMenu((typed = [...typed, e.key]), ids);
      if (!found.more) found = matchMenu((typed = [e.key]), ids);
      clearTimeout(timer);
      if (!found.more) return void (typed = []);
      e.preventDefault();
      e.stopPropagation();
      if (!found.id) return void (timer = setTimeout(() => (typed = []), PENDING_MS));
      typed = [];
      const entry = entries[ids.indexOf(found.id)];
      // A submenu opens to the side, and takes the focus with it, on the right arrow.
      if (entry.getAttribute('aria-haspopup')) {
        entry.focus();
        entry.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
      } else entry.click();
    };
    addEventListener('keydown', onKey, true);
    return () => {
      clearTimeout(timer);
      removeEventListener('keydown', onKey, true);
    };
  }, []);

  // The button in the top bar.
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if ((e.target as Element).closest('[data-cmd~=help]')) setHelp((open) => !open);
    };
    addEventListener('click', onClick);
    return () => removeEventListener('click', onClick);
  }, []);

  return (
    <>
      {tip && tip.anchor.isConnected && <KeyTip tip={tip} />}
      {pending && (
        <div class="showcmd" role="status">
          <p class="mb-1">
            {pending.typed.map((key, i) => (
              <kbd key={i} class="kbd">
                {keyName(key)}
              </kbd>
            ))}{' '}
            …
          </p>
          {pending.next.map((c) => (
            <p key={c.id} class="flex items-center gap-3">
              <kbd class="kbd">{c.keys.slice(pending.typed.length).map(keyName).join(' ')}</kbd>
              <span class="text-fg-2">{c.label}</span>
            </p>
          ))}
        </div>
      )}
      {help && <ShortcutsHelp view={view} onClose={() => setHelp(false)} />}
    </>
  );
}
