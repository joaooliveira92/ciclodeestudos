/**
 * Which queued subject the progressive plan offers next, and what holds it back. An offer is advice: the
 * student can activate any queued subject by hand. Nothing about offers is stored.
 */
import type { AppState } from '../db/types';
import { isActive } from './calc';
import { addDays, totalHours } from './calendar';
import { activeCap, isQueued, planMode } from './plan';
import { daysBetween } from './questions';

/** How far back consistency is judged. */
export const PACE_DAYS = 28;
/** The share of the planned time that counts as keeping up, in percent. */
export const PACE_PERCENT = 80;
/** From this many days before the exam on, the plan offers nothing more. */
export const EXAM_LOCK_DAYS = 90;
/** The least time between subjects once there is an exam date, where no finished reading is asked for. */
export const EXAM_SPACING_DAYS = 30;

export type OfferBlock =
  | { kind: 'limit'; cap: number }
  | { kind: 'exam' }
  /** Every finished reading has already brought a subject in. `tracked`: whether any has a lesson total. */
  | { kind: 'reading'; tracked: boolean }
  | { kind: 'spacing'; days: number }
  | { kind: 'pace'; percent: number }
  | { kind: 'unstudied'; names: string[] };

export interface Offer {
  /** The first in the queue, which keeps the order of the subjects. */
  subject: { id: number; name: string };
  /** Null when it is ready to be activated. */
  blocked: OfferBlock | null;
}

type Read = Pick<AppState, 'subjects' | 'profile' | 'days' | 'progress' | 'studyLog'>;

/** Null without a plan or with nothing queued. */
export function nextOffer({ subjects, profile, days, progress, studyLog }: Read, today: string): Offer | null {
  const { plan_start: start, exam_date: exam } = profile;
  if (start === null) return null;
  const named = subjects.filter(isActive);
  const subject = named.filter((s) => isQueued(s, start)).sort((a, b) => a.sort_order - b.sort_order || a.id - b.id)[0];
  if (!subject) return null;
  const active = named.filter((s) => !isQueued(s, start));
  const offer = (blocked: OfferBlock | null): Offer => ({ subject: { id: subject.id, name: subject.name }, blocked });

  const cap = activeCap(start, today);
  if (active.length >= cap) return offer({ kind: 'limit', cap });

  const ids = new Set(active.map((s) => s.id));
  if (planMode(exam, today) === 'post') {
    if (daysBetween(today, exam!) <= EXAM_LOCK_DAYS) return offer({ kind: 'exam' });
    const latest = active.reduce((last, s) => (s.activated_on! > last ? s.activated_on! : last), start);
    const wait = EXAM_SPACING_DAYS - daysBetween(latest, today);
    if (wait > 0) return offer({ kind: 'spacing', days: wait });
  } else {
    // Each finished reading earns one subject beyond those the plan started with.
    const lessons = progress.filter((p) => ids.has(p.subject_id) && (p.total_lessons ?? 0) > 0);
    const finished = lessons.filter((p) => p.current_lesson >= p.total_lessons!).length;
    const added = active.filter((s) => s.activated_on! > start).length;
    if (finished <= added) return offer({ kind: 'reading', tracked: lessons.length > 0 });
  }

  const earliest = addDays(today, 1 - PACE_DAYS);
  const from = earliest > start ? earliest : start;
  // Time on a queued subject is not keeping up with the plan.
  const recent = studyLog.filter((e) => ids.has(e.subject_id) && e.date >= from && e.date <= today);
  // Today can still be studied, so its hours are not asked for yet.
  const dates: string[] = [];
  for (let date = from; date < today; date = addDays(date, 1)) dates.push(date);
  const planned = totalHours(days, dates) * 60;
  const done = recent.reduce((sum, e) => sum + e.minutes, 0);
  if (planned > 0 && done * 100 < planned * PACE_PERCENT) return offer({ kind: 'pace', percent: Math.floor((done * 100) / planned) });

  const studied = new Set(recent.map((e) => e.subject_id));
  const unstudied = active.filter((s) => !studied.has(s.id)).map((s) => s.name);
  return offer(unstudied.length > 0 ? { kind: 'unstudied', names: unstudied } : null);
}
