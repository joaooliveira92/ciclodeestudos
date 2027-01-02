/**
 * The progressive plan: subjects wait in a queue and join the cycle a few at a time. Without a start date
 * there is no plan, and every subject is in the cycle.
 */
import type { Config, Subject } from '../db/types';
import { daysBetween } from './questions';

/** How many subjects the plan starts with; past these, the others wait for an offer. */
export const START_SIZE = 8;
/** The least days between the last addition and the next offer. */
export const GAP_DAYS = 10;

export const isQueued = (subject: Pick<Subject, 'activated_on'>, planStart: string | null) =>
  planStart !== null && subject.activated_on === null;

/** Day 1 is the day it started; a clock set back doesn't go below it. */
export const planDay = (planStart: string, today: string) => Math.max(1, daysBetween(planStart, today) + 1);

/** The typed number of subjects, which a plan leaves aside: the cycle is shared by the active ones. */
export const planTarget = (config: Config, planStart: string | null) => (planStart === null ? config.target_subject_count : null);
