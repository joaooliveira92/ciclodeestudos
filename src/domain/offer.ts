/**
 * Which queued subjects the progressive plan offers next, and what holds them back. An offer is advice: the
 * student can activate any queued subject by hand. Nothing about offers is stored.
 */
import type { AppState } from '../db/types';
import { isActive } from './calc';
import { addDays, totalHours } from './calendar';
import { phaseDays } from './phase';
import { CORE_CAP, CORE_DAYS, isQueued, nextBatchDay, planDay, scheduledRoster } from './plan';

/** How far back consistency is judged. */
export const PACE_DAYS = 28;
/** The share of the planned time that counts as keeping up, in percent. */
export const PACE_PERCENT = 80;
export type OfferBlock =
  /** The plan is too new to judge the pace; offers start on `day`. */
  | { kind: 'core'; day: number }
  | { kind: 'exam' }
  /** This batch is in the cycle. `day`: when the next one is due, null once the last one was. */
  | { kind: 'schedule'; day: number | null }
  | { kind: 'pace'; percent: number }
  | { kind: 'unstudied'; names: string[] };

export interface Offer {
  /** The batch due, from the front of the queue, which keeps the order of the subjects; at least one. */
  subjects: { id: number; name: string }[];
  /** Null when they are ready to be activated. */
  blocked: OfferBlock | null;
  /** Why activating by hand would be early, whatever the schedule says; null when it would not. */
  holdback: OfferBlock | null;
}

type Read = Pick<AppState, 'subjects' | 'profile' | 'days' | 'studyLog'>;

/** Null without a plan or with nothing queued. */
export function nextOffer({ subjects, profile, days, studyLog }: Read, today: string): Offer | null {
  const { plan_start: start, study_phase: phase } = profile;
  if (start === null) return null;
  const named = subjects.filter(isActive);
  const queue = named.filter((s) => isQueued(s, start)).sort((a, b) => a.sort_order - b.sort_order || a.id - b.id);
  if (queue.length === 0) return null;
  const active = named.filter((s) => !isQueued(s, start));
  const day = planDay(start, today);

  // Time and progress: what any addition waits for.
  const held = (): OfferBlock | null => {
    // A sprint takes up nothing new.
    if (phase === 'post') return { kind: 'exam' };
    if (day <= PACE_DAYS) return { kind: 'core', day: PACE_DAYS + 1 };

    const earliest = addDays(today, 1 - PACE_DAYS);
    const from = earliest > start ? earliest : start;
    // Time on a queued subject is not keeping up with the plan.
    const ids = new Set(active.map((s) => s.id));
    const recent = studyLog.filter((e) => ids.has(e.subject_id) && e.date >= from && e.date <= today);
    // Today can still be studied, so its hours are not asked for yet.
    const dates: string[] = [];
    for (let date = from; date < today; date = addDays(date, 1)) dates.push(date);
    const planned = totalHours(phaseDays(days, phase), dates) * 60;
    const done = recent.reduce((sum, e) => sum + e.minutes, 0);
    if (planned > 0 && done * 100 < planned * PACE_PERCENT) return { kind: 'pace', percent: Math.floor((done * 100) / planned) };

    const studied = new Set(recent.map((e) => e.subject_id));
    const unstudied = active.filter((s) => !studied.has(s.id)).map((s) => s.name);
    return unstudied.length > 0 ? { kind: 'unstudied', names: unstudied } : null;
  };

  const holdback = held();
  // The core fills one subject at a time; after it, the schedule sets the batches.
  const due = day <= CORE_DAYS ? Math.min(1, CORE_CAP - active.length) : scheduledRoster(day) - active.length;
  const waiting = holdback?.kind !== 'exam' && due <= 0;
  return {
    subjects: queue.slice(0, Math.max(1, due)).map(({ id, name }) => ({ id, name })),
    blocked: waiting ? { kind: 'schedule', day: nextBatchDay(day) } : holdback,
    holdback,
  };
}
