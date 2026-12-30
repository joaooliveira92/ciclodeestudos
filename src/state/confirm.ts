export interface Question {
  title: string;
  description: string;
  confirmLabel: string;
  /** `danger`, the default, is for what deletes data. */
  tone?: 'danger' | 'default';
}

export type Pending = Question & { answer: (yes: boolean) => void };

let show: ((pending: Pending) => void) | null = null;

/** The dialog registers itself here. */
export function setConfirmHost(host: typeof show) {
  show = host;
}

/** Asks in the app's one confirmation dialog, which works above any other dialog. */
export function confirm(question: Question): Promise<boolean> {
  return new Promise((answer) => (show ? show({ ...question, answer }) : answer(false)));
}
