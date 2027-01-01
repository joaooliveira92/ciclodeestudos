import { commandById, keyName } from '../keys/keymap';

/** A menu entry's keys, at its end, not shown on touch screens. The entry carries `data-menu-cmd`, which is what they press. */
export function MenuKeys({ id }: { id: string }) {
  return (
    <span class="num ml-auto pl-3 text-xs text-fg-3 pointer-coarse:hidden" aria-hidden="true">
      {commandById(id)!.keys.map(keyName).join(' ')}
    </span>
  );
}

/** The keys of one command, as key caps. */
export function Keys({ id }: { id: string }) {
  return (
    <span class="inline-flex gap-1">
      {commandById(id)!.keys.map((key, i) => (
        <kbd key={i} class="kbd">
          {keyName(key)}
        </kbd>
      ))}
    </span>
  );
}
