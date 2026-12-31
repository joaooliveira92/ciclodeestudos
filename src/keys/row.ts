/** Commands about the selected row, handed to the component that owns it. */
import { useEffect, useRef } from 'preact/hooks';

const EVENT = 'oce:command';

interface Sent {
  command: string;
  kind?: string;
  id: number;
}

export const send = (command: string, row: HTMLElement | null) =>
  dispatchEvent(new CustomEvent<Sent>(EVENT, { detail: { command, kind: row?.dataset.row, id: Number(row?.dataset.id) } }));

export function useKeyCommands(run: (command: string, id: number, kind?: string) => void) {
  const latest = useRef(run);
  latest.current = run;
  useEffect(() => {
    const listener = (e: Event) => {
      const { command, id, kind } = (e as CustomEvent<Sent>).detail;
      latest.current(command, id, kind);
    };
    addEventListener(EVENT, listener);
    return () => removeEventListener(EVENT, listener);
  }, []);
}
