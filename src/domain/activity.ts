import type { Activity } from '../db/types';
import { formatHoursMinutes } from './format';
import { formatAccuracy } from './questions';
import { messages } from '../i18n/locale';

const msg = messages(
  {
    totals: (count: string, focus: string, pauses: string, efficiency: string) =>
      `${count} · Tempo de foco: ${focus} · Pausas: ${pauses} · Eficiência: ${efficiency}`,
    count: (n: number) => (n === 1 ? '1 atividade' : `${n} atividades`),
  },
  {
    totals: (count: string, focus: string, pauses: string, efficiency: string) =>
      `${count} · Focus time: ${focus} · Pauses: ${pauses} · Efficiency: ${efficiency}`,
    count: (n: number) => (n === 1 ? '1 activity' : `${n} activities`),
  },
);

export const formatMinutes = (minutes: number) => formatHoursMinutes(minutes) ?? `${minutes} min`;

/** `01:02:03`, for a running timer. */
export const formatClock = (seconds: number) =>
  [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60].map((n) => String(n).padStart(2, '0')).join(':');

export interface ActivityDay {
  date: string;
  minutes: number;
  activities: Activity[];
}

/** Days with something recorded, in the order of the list given. */
export function byDay(activities: Activity[]): ActivityDay[] {
  const days = new Map<string, ActivityDay>();
  for (const activity of activities) {
    const day = days.get(activity.date) ?? { date: activity.date, minutes: 0, activities: [] };
    day.minutes += activity.minutes;
    day.activities.push(activity);
    days.set(activity.date, day);
  }
  return [...days.values()];
}

/** A day's totals in one line. */
export function dayTotals({ activities, minutes }: ActivityDay) {
  const pauses = pauseSummary(activities);
  return msg.totals(countLabel(activities.length), formatMinutes(minutes), formatPauses(pauses.count, pauses.seconds), formatAccuracy(pauses.efficiency));
}

export const countLabel = (count: number) => msg.count(count);

/** Focus over focus and pause, from 0 to 1. Null when the pauses are unknown or there is no time at all. */
export const efficiency = (focusSeconds: number, pauseSeconds: number | null) =>
  pauseSeconds === null || focusSeconds + pauseSeconds <= 0 ? null : focusSeconds / (focusSeconds + pauseSeconds);

/** `2 (00:05:00)`, `0`, or a dash when unknown. */
export const formatPauses = (count: number | null, seconds: number | null) =>
  count === null || seconds === null ? '—' : count === 0 ? '0' : `${count} (${formatClock(seconds)})`;

/** Pauses and efficiency over the activities that know them; all null when none does. */
export function pauseSummary(activities: Activity[]) {
  const known = activities.filter((a) => a.pause_seconds !== null);
  if (known.length === 0) return { count: null, seconds: null, efficiency: null };
  const seconds = known.reduce((n, a) => n + a.pause_seconds!, 0);
  return {
    count: known.reduce((n, a) => n + a.pause_count!, 0),
    seconds,
    efficiency: efficiency(known.reduce((n, a) => n + a.duration_seconds, 0), seconds),
  };
}
