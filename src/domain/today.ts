/** What the today page shows: the block to study, the reviews due and the effort so far. */
import type { Activity, Day, QuestionTopic, StudyCursor } from '../db/types';
import type { CycleItem } from './calc';
import { addDays, hoursOn, totalHours, weekDates } from './calendar';
import { blockTime } from './progress';
import { todayInSaoPaulo } from './date';
import { dueDates, PRIORITY_RANK, reviewStatuses } from './questions';

export interface NextStudy {
  item: CycleItem;
  /** Whole minutes of the block still to study; null while the cycle has no time to share. */
  minutes: number | null;
  /** The block was left unfinished. */
  continuing: boolean;
}

/** The subject after the block under way: the one the cursor names, or the next in the order of the cycle. */
export function followingItem(items: CycleItem[], cursor: StudyCursor): CycleItem | undefined {
  const at = items.findIndex((i) => i.subject.id === cursor.stopped_subject_id);
  return items.find((i) => i.subject.id === cursor.next_subject_id) ?? items[(at + 1) % items.length];
}

/**
 * The block the student stopped in, while part of it is left. Otherwise the next subject, as set in
 * the resume bar or by the order of the cycle.
 */
export function nextStudy(items: CycleItem[], cursor: StudyCursor): NextStudy | null {
  if (items.length === 0) return null;
  const stopped = items.find((i) => i.subject.id === cursor.stopped_subject_id);
  if (stopped && cursor.elapsed_minutes > 0) {
    const { remaining } = blockTime(stopped.allocated, cursor.elapsed_minutes);
    if (remaining) return { item: stopped, minutes: remaining, continuing: true };
  }
  const item = followingItem(items, cursor)!;
  const minutes = item.allocated === null ? 0 : Math.round(item.allocated);
  return { item, minutes: minutes || null, continuing: false };
}

export interface LastStudy {
  topic: QuestionTopic | null;
  /** The activity that holds the latest note. */
  noted: Activity | null;
}

/**
 * Where the student left a subject: the topic and the note of its latest activities, each looked for on
 * its own, so that a session saved without one doesn't hide it. `activities` come ordered by date and start.
 * A topic deleted or moved to another subject is passed over.
 */
export function lastStudy(activities: Activity[], topics: QuestionTopic[], subjectId: number): LastStudy {
  const own = new Map(topics.filter((t) => t.subject_id === subjectId).map((t) => [t.id, t]));
  const last: LastStudy = { topic: null, noted: null };
  for (let i = activities.length - 1; i >= 0 && !(last.topic && last.noted); i--) {
    const activity = activities[i];
    if (activity.subject_id !== subjectId) continue;
    last.topic ??= own.get(activity.topic_id!) ?? null;
    if (activity.notes.trim()) last.noted ??= activity;
  }
  return last;
}

export interface DueReview {
  topic: QuestionTopic;
  /** The pass to do: 1 for R1. */
  index: number;
  due: string;
}

/** One review for each topic that has one due, the longest waiting first, then by priority; a sprint swaps the two. */
export function dueReviews(topics: QuestionTopic[], today: string, gaps: number[], priorityFirst = false): DueReview[] {
  const list: DueReview[] = [];
  for (const topic of topics) {
    const index = reviewStatuses(topic, today, gaps).findIndex((s) => s === 'late' || s === 'today') + 1;
    if (index > 0) list.push({ topic, index, due: dueDates(topic.rounds, gaps)[index]! });
  }
  const rank = ({ topic }: DueReview) => (topic.priority ? PRIORITY_RANK[topic.priority] : 0);
  const age = (a: DueReview, b: DueReview) => a.due.localeCompare(b.due);
  return list.sort((a, b) => (priorityFirst ? rank(b) - rank(a) || age(a, b) : age(a, b) || rank(b) - rank(a)));
}

export interface PlanWeek {
  /** The Monday. */
  from: string;
  /** Minutes the availability gives the week, from the first day with study on. */
  planned: number;
  done: number;
}

export interface WeekReview {
  /** This week first, then up to three before it, none from before the first study. */
  weeks: PlanWeek[];
  /** Minutes short of what was planned up to yesterday. Today can still be studied. */
  behind: number;
  /** Minutes to go to meet this week's plan. */
  left: number;
  /** Days from today to Sunday with planned time still to study; today counts until its hours are met. */
  daysLeft: number;
  /** An equal share of `left` for each of those days; null when it would ask one of them for more than its plan. */
  daily: number | null;
  /** Minutes of `left` that don't fit in the plan of those days. They are let go, not asked for. */
  over: number;
  /** The last three weeks, all of them whole, ended under `ON_PLAN` of the plan. */
  keepsMissing: boolean;
}

const ON_PLAN = 0.9;

/**
 * The plan against what was studied, week by week from Monday. Null with nothing to compare: no hours
 * planned or nothing studied yet. Past availability is not stored, so past weeks are held to today's.
 */
export function weekReview(days: Day[], studied: Map<string, number>, today: string): WeekReview | null {
  let start: string | null = null;
  for (const [date, minutes] of studied) if (minutes > 0 && (start === null || date < start)) start = date;
  if (start === null || days.every((d) => d.net_hours === 0)) return null;

  const planned = (dates: string[]) => Math.round(totalHours(days, dates.filter((d) => d >= start)) * 60);
  const weeks: PlanWeek[] = [];
  for (let back = 0; back < 4; back++) {
    const dates = weekDates(addDays(today, -7 * back));
    if (dates[6] < start) break;
    weeks.push({ from: dates[0], planned: planned(dates), done: dates.reduce((sum, d) => sum + (studied.get(d) ?? 0), 0) });
  }

  const [current, ...past] = weeks;
  const dates = weekDates(today);
  const left = Math.max(0, current.planned - current.done);
  const rooms = dates
    .filter((d) => d >= today)
    .map((d) => Math.round(hoursOn(days, d) * 60) - (d === today ? (studied.get(d) ?? 0) : 0))
    .filter((minutes) => minutes > 0);
  const share = Math.ceil(left / rooms.length);
  return {
    weeks,
    behind: Math.max(0, planned(dates.filter((d) => d < today)) - current.done),
    left,
    daysLeft: rooms.length,
    daily: rooms.length > 0 && rooms.every((room) => share <= room) ? share : null,
    over: Math.max(0, left - rooms.reduce((sum, room) => sum + room, 0)),
    keepsMissing: past.length === 3 && past.every((w) => w.from >= start && w.done < w.planned * ON_PLAN),
  };
}

/**
 * The days studied plus the session under way or paused, on the day it began: where saving it puts it,
 * rounded as saving does.
 */
export function withSession(studied: Map<string, number>, startedAt: number, seconds: number): Map<string, number> {
  const minutes = Math.round(seconds / 60);
  if (minutes === 0) return studied;
  const date = todayInSaoPaulo(new Date(startedAt));
  return new Map(studied).set(date, (studied.get(date) ?? 0) + minutes);
}

/**
 * A block longer than `max` minutes is studied in equal sessions no longer than it. Returns the next
 * one; what is left of the block splits the same way afterwards.
 */
export function nextSession(minutes: number, max: number) {
  const sessions = max > 0 ? Math.ceil(minutes / max) : 1;
  return { sessions, minutes: Math.ceil(minutes / sessions) };
}

/** The break a block of `minutes` earns: a fifth of it, from 5 to 15 minutes. */
export const breakMinutes = (minutes: number) => Math.min(15, Math.max(5, Math.round(minutes / 5)));
