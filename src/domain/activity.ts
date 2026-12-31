import type { Activity } from '../db/types';
import { formatHoursMinutes } from './format';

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

export const countLabel = (count: number) => (count === 1 ? '1 atividade' : `${count} atividades`);
