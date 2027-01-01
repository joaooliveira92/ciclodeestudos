/**
 * The progressive plan: subjects wait in a queue and join the cycle a few at a time. Without a start date
 * there is no plan, and every subject is in the cycle.
 */
import type { Config, Subject } from '../db/types';
import { daysBetween } from './questions';

/** The plan's first days, when the cap is the lower one. */
export const CORE_DAYS = 60;
export const CORE_CAP = 8;
export const FULL_CAP = 22;

export const isQueued = (subject: Pick<Subject, 'activated_on'>, planStart: string | null) =>
  planStart !== null && subject.activated_on === null;

/** Day 1 is the day it started; a clock set back doesn't go below it. */
export const planDay = (planStart: string, today: string) => Math.max(1, daysBetween(planStart, today) + 1);

/** How many subjects the plan holds today. It is advice: the student may confirm past it. */
export const activeCap = (planStart: string, today: string) => (planDay(planStart, today) <= CORE_DAYS ? CORE_CAP : FULL_CAP);

/** Post-Edital while there is an exam ahead, today included; Pre-Edital with no date or a past one. */
export const planMode = (examDate: string | null, today: string): 'pre' | 'post' =>
  examDate !== null && examDate >= today ? 'post' : 'pre';

/** The typed number of subjects, which a plan leaves aside: the cycle is shared by the active ones. */
export const planTarget = (config: Config, planStart: string | null) => (planStart === null ? config.target_subject_count : null);
