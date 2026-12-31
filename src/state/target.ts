import { createContext } from 'preact';
import { useContext } from 'preact/hooks';
import { DEFAULT_ACCURACY_TARGET } from '../db/types';
import { accuracyTone } from '../domain/questions';

/**
 * The accuracy target in force, in percent: the one of the settings, replaced around a subject or a
 * topic that has its own.
 */
export const AccuracyTarget = createContext(DEFAULT_ACCURACY_TARGET);

/** `accuracyTone` against the target in force, or against `own` for a line that has one. */
export function useTone() {
  const target = useContext(AccuracyTarget);
  return (ratio: number | null, own?: number | null) => accuracyTone(ratio, own ?? target);
}
