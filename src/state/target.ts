import { createContext } from 'preact';
import { useContext } from 'preact/hooks';
import { DEFAULT_ACCURACY_TARGET } from '../db/types';
import { accuracyTone } from '../domain/questions';

/** The accuracy target of the settings, in percent. */
export const AccuracyTarget = createContext(DEFAULT_ACCURACY_TARGET);

/** `accuracyTone` against the student's own target. */
export function useTone() {
  const target = useContext(AccuracyTarget);
  return (ratio: number | null) => accuracyTone(ratio, target);
}
