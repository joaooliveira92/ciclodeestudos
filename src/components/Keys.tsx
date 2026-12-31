import { commandById, keyName } from '../keys/keymap';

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
