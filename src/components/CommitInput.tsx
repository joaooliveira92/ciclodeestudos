import { useRef, useState } from 'preact/hooks';

interface Props {
  /** Last saved value, as text. */
  value: string;
  /** Receives the typed text on blur or Enter. Ignoring it reverts the field. */
  onCommit: (raw: string) => void;
  id?: string;
  class?: string;
  inputMode?: 'decimal' | 'numeric';
  placeholder?: string;
  disabled?: boolean;
  title?: string;
  'aria-label'?: string;
  'aria-invalid'?: boolean;
  'aria-describedby'?: string;
}

export function CommitInput({ value, onCommit, ...rest }: Props) {
  const [draft, setDraft] = useState<string | null>(null);
  // Read through a ref so Enter followed by blur cannot commit twice.
  const draftRef = useRef<string | null>(null);

  const update = (next: string | null) => {
    draftRef.current = next;
    setDraft(next);
  };

  const commit = () => {
    const raw = draftRef.current;
    if (raw === null) return;
    update(null);
    onCommit(raw);
  };

  return (
    <input
      type="text"
      autocomplete="off"
      {...rest}
      value={draft ?? value}
      onInput={(e) => update(e.currentTarget.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter' && !e.isComposing) commit();
        if (e.key === 'Escape' && draftRef.current !== null) {
          // Cancels the edit only; keeps an enclosing dialog open.
          e.preventDefault();
          update(null);
        }
      }}
    />
  );
}
