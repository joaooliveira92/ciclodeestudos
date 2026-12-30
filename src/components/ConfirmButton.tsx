import type { ComponentChildren } from 'preact';
import { useEffect, useState } from 'preact/hooks';

/** A button that asks once more before acting, and forgets the question after a few seconds. */
export function ConfirmButton(props: {
  ask: boolean;
  confirmText: string;
  onConfirm: () => void;
  label: string;
  class: string;
  children: ComponentChildren;
}) {
  const [confirming, setConfirming] = useState(false);
  useEffect(() => {
    if (!confirming) return;
    const timer = setTimeout(() => setConfirming(false), 5000);
    return () => clearTimeout(timer);
  }, [confirming]);

  return (
    <button
      type="button"
      class={confirming ? 'btn border-danger! text-danger!' : props.class}
      aria-label={confirming ? undefined : props.label}
      title={props.label}
      onClick={() => {
        if (props.ask && !confirming) return setConfirming(true);
        setConfirming(false);
        props.onConfirm();
      }}
    >
      {confirming ? props.confirmText : props.children}
    </button>
  );
}
