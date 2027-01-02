import { createContext } from 'preact';
import { useContext } from 'preact/hooks';

/** Each subject's colour slot, by id. */
export const SubjectColors = createContext(new Map<number, number>());

/** A touch of the subject's colour beside its name, which stays what identifies it. */
export function SubjectMark({ id, class: className = '' }: { id: number; class?: string }) {
  const slot = useContext(SubjectColors).get(id);
  if (slot === undefined) return null;
  return (
    <span
      class={`inline-block h-[0.72em] w-[3px] shrink-0 rounded-full align-baseline ${className}`}
      style={{ background: `color-mix(in srgb, var(--cat-${slot}) 75%, var(--panel))` }}
      data-subject-color={slot}
      aria-hidden="true"
    />
  );
}
