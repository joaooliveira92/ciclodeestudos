import type { EmphasisChange, Subject } from '../db/types';
import { isActive } from './calc';
import { EMPHASIS_MAX, EMPHASIS_MIN } from './parse';

export const totalPoints = (subjects: Subject[]) => subjects.reduce((sum, s) => sum + (s.points ?? 0), 0);

/**
 * Turns points and weight into an emphasis: each subject's share relative to the average one, so the
 * average subject gets 1,0. Relevance is points × weight (weight 1 when unset); if no subject has
 * points, weight alone. Subjects without that information are left out, keeping their emphasis.
 * The result is limited to the slider's range and step.
 */
export function suggestEmphases(subjects: Subject[]): EmphasisChange[] {
  const named = subjects.filter(isActive);
  const byPoints = named.some((s) => s.points !== null);
  const rated = named
    .map((s) => ({
      id: s.id,
      relevance: byPoints ? (s.points === null ? null : s.points * (s.weight ?? 1)) : s.weight,
    }))
    .filter((s): s is { id: number; relevance: number } => s.relevance !== null);

  const average = rated.reduce((sum, s) => sum + s.relevance, 0) / rated.length;
  if (!(average > 0)) return [];
  return rated.map(({ id, relevance }) => ({
    id,
    emphasis: Math.min(EMPHASIS_MAX, Math.max(EMPHASIS_MIN, Math.round((relevance / average) * 10) / 10)),
  }));
}
