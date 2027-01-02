/** The first set-up of a student: when it is offered, and the beginner's ramp-up. */
import type { AppState, Day, StudentProfile } from '../db/types';
import { isActive } from './calc';
import { daysBetween } from './questions';

/** What a beginner is advised not to pass in the first weeks, in hours a day. */
export const RAMP_CAP = 3;
/** How many weeks the cap lasts. */
export const RAMP_WEEKS = 2;
/** What each later week adds, unless the exam is too close for steps this small. */
const RAMP_STEP = 0.5;

/** A brand-new app: nothing says who studies here, and no cycle was started. */
export const needsOnboarding = ({ profile, subjects, days }: AppState) =>
  !profile.onboarded_on && !profile.full_name.trim() && !subjects.some(isActive) && days.every((d) => d.net_hours === 0);

/**
 * The hours a day of each week, from `start` until the target. The first weeks hold the cap; later ones rise
 * evenly, in fewer and larger steps when the exam leaves too few weeks. With no week left to rise in, it
 * stays at the cap.
 */
export function rampSchedule(target: number, start: string, examDate: string | null): number[] {
  const weeks = examDate === null ? Infinity : Math.max(1, Math.ceil(daysBetween(start, examDate) / 7));
  const capped = Array<number>(Math.min(RAMP_WEEKS, weeks)).fill(Math.min(RAMP_CAP, target));
  const needed = Math.max(0, Math.ceil((target - RAMP_CAP) / RAMP_STEP));
  const steps = Math.max(0, Math.min(needed, weeks - RAMP_WEEKS));
  // Squeezed steps are kept to quarters of an hour; the last one lands exactly on the target.
  const rising = Array.from({ length: steps }, (_, i) => {
    if (steps === needed) return Math.min(target, RAMP_CAP + RAMP_STEP * (i + 1));
    return i === steps - 1 ? target : Math.round((RAMP_CAP + ((target - RAMP_CAP) * (i + 1)) / steps) * 4) / 4;
  });
  return [...capped, ...rising];
}

/** Whether the ramp-up is worth offering. */
export const rampAdvised = (level: StudentProfile['experience_level'], hours: number) => level === 'beginner' && hours > RAMP_CAP;

/** The week of the ramp-up that `date` falls in, from 0. */
const rampWeek = (start: string, date: string, weeks: number) => Math.min(weeks - 1, Math.max(0, Math.floor(daysBetween(start, date) / 7)));

/**
 * The availability as the ramp-up had it on `date`: a day still holding the hours it last wrote held that week's
 * then. Without this, each rise would ask more of the weeks already gone.
 */
export function rampedDays({ ramp_start: start, ramp_applied: applied, ramp_hours: hours }: StudentProfile, days: Day[], date: string) {
  if (!hours || start === null || applied === null || date < start) return days;
  const schedule = hours.split(',').map(Number);
  const then = schedule[rampWeek(start, date, schedule.length)];
  return then >= 0 && then < applied ? days.map((d) => (d.net_hours === applied ? { ...d, net_hours: then } : d)) : days;
}

/**
 * The hours the ramp-up asks for today, if the availability still has to follow it: only days that hold what
 * it last wrote are its own, so a day changed by hand stays as the student left it. Null with nothing to do.
 */
export function rampStep(profile: StudentProfile, days: Day[], today: string) {
  const { ramp_start: start, ramp_applied: from } = profile;
  const schedule = profile.ramp_hours.split(',').map(Number);
  if (!profile.ramp_hours || start === null || from === null || !schedule.every((h) => h >= 0 && h <= 24)) return null;
  const week = rampWeek(start, today, schedule.length);
  const to = schedule[week];
  // A clock set back must not take hours away.
  if (to <= from || !days.some((d) => d.net_hours === from)) return null;
  return { week: week + 1, from, to };
}
