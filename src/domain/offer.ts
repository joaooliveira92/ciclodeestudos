/**
 * Which queued subject the progressive plan offers next, and what holds them back. An offer is advice: the
 * student can activate any queued subject by hand. Nothing about offers is stored.
 */
import type { AppState } from '../db/types';
import { isActive } from './calc';
import { addDays, totalHours } from './calendar';
import { rampedDays } from './onboarding';
import { phaseDays } from './phase';
import { GAP_DAYS, isQueued, planDay } from './plan';

/** How far back consistency is judged. */
export const PACE_DAYS = 28;
/** The share of the planned time that counts as keeping up, in percent. */
export const PACE_PERCENT = 80;
export type OfferBlock =
  /** The plan is too new to judge the pace; offers start on `day`. */
  | { kind: 'early'; day: number }
  | { kind: 'exam' }
  /** One was added lately; the next is offered on `day`. */
  | { kind: 'spacing'; day: number }
  | { kind: 'pace'; percent: number }
  | { kind: 'unstudied'; names: string[] };

export interface Offer {
  /** The front of the queue, which keeps the order of the subjects. */
  subject: { id: number; name: string };
  /** Null when it is ready to be activated. */
  blocked: OfferBlock | null;
  /** Why activating by hand would be early, however lately one was added; null when it would not. */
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
    if (day <= PACE_DAYS) return { kind: 'early', day: PACE_DAYS + 1 };

    const earliest = addDays(today, 1 - PACE_DAYS);
    const from = earliest > start ? earliest : start;
    // Time on a queued subject is not keeping up with the plan.
    const ids = new Set(active.map((s) => s.id));
    const recent = studyLog.filter((e) => ids.has(e.subject_id) && e.date >= from && e.date <= today);
    // Today can still be studied, so its hours are not asked for yet.
    const dates: string[] = [];
    for (let date = from; date < today; date = addDays(date, 1)) dates.push(date);
    const planned = dates.reduce((sum, date) => sum + totalHours(phaseDays(rampedDays(profile, days, date), phase), [date]), 0) * 60;
    const done = recent.reduce((sum, e) => sum + e.minutes, 0);
    if (planned > 0 && done * 100 < planned * PACE_PERCENT) return { kind: 'pace', percent: Math.floor((done * 100) / planned) };

    const studied = new Set(recent.map((e) => e.subject_id));
    const unstudied = active.filter((s) => !studied.has(s.id)).map((s) => s.name);
    return unstudied.length > 0 ? { kind: 'unstudied', names: unstudied } : null;
  };

  const holdback = held();
  // Stored dates compare as text.
  const last = active.reduce((latest, s) => (s.activated_on! > latest ? s.activated_on! : latest), '');
  const due = last && addDays(last, GAP_DAYS);
  const spacing: OfferBlock | null = due > today ? { kind: 'spacing', day: planDay(start, due) } : null;
  const { id, name } = queue[0];
  return { subject: { id, name }, blocked: holdback ?? spacing, holdback };
}
