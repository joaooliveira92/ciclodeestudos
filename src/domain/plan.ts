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
/** Fewer active subjects than this and the core is still being put together. */
export const CORE_MIN = 5;
/** After the core phase a batch is due every `BATCH_DAYS`, until the roster is reached on Day 151. */
export const BATCH_DAYS = 30;
export const BATCH_SIZE = 3;
export const ROSTER = 18;
const BATCHES = 4;

/** Which batch `day` is in, 0 in the core phase. */
const batch = (day: number) => (day <= CORE_DAYS ? 0 : Math.min(BATCHES, 1 + Math.floor((day - CORE_DAYS - 1) / BATCH_DAYS)));

/** How many active subjects the schedule asks for on `day`: 9, 12, 15 and then 18. */
export const scheduledRoster = (day: number) => (batch(day) === 0 ? 0 : ROSTER - BATCH_SIZE * (BATCHES - batch(day)));

/** The day the next batch is due; null once the last one was. */
export const nextBatchDay = (day: number) => (batch(day) === BATCHES ? null : CORE_DAYS + 1 + BATCH_DAYS * batch(day));

export const isQueued = (subject: Pick<Subject, 'activated_on'>, planStart: string | null) =>
  planStart !== null && subject.activated_on === null;

/** Day 1 is the day it started; a clock set back doesn't go below it. */
export const planDay = (planStart: string, today: string) => Math.max(1, daysBetween(planStart, today) + 1);

/** How many subjects the plan holds today. It is advice: the student may confirm past it. */
export const activeCap = (planStart: string, today: string) => (planDay(planStart, today) <= CORE_DAYS ? CORE_CAP : FULL_CAP);

/** The typed number of subjects, which a plan leaves aside: the cycle is shared by the active ones. */
export const planTarget = (config: Config, planStart: string | null) => (planStart === null ? config.target_subject_count : null);
