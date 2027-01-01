import { useEffect, useRef } from 'preact/hooks';
import type { AppState } from '../db/types';
import { formatDecimal } from '../domain/format';
import { rampStep } from '../domain/onboarding';
import { messages } from '../i18n/locale';
import { toast } from './toast';

const msg = messages(
  {
    title: (week: number) => `Rampa de estudos: semana ${week}`,
    now: (hours: string) => `Sua meta agora é de ${hours} h por dia.`,
  },
  {
    title: (week: number) => `Study ramp-up: week ${week}`,
    now: (hours: string) => `Your goal is now ${hours} h a day.`,
  },
);

/** Moves the availability along the beginner's ramp-up as its weeks arrive, saying so. */
export function useRampUp(state: AppState | null, today: string, advance: (today: string) => unknown) {
  const step = state && rampStep(state.profile, state.days, today);
  // Asked once for each change, or a write still in flight would be sent again.
  const asked = useRef('');
  useEffect(() => {
    if (!step) return;
    const key = `${step.from}>${step.to}`;
    if (asked.current === key) return;
    asked.current = key;
    advance(today);
    toast({ title: msg.title(step.week), description: msg.now(formatDecimal(step.to)) });
  }, [step?.from, step?.to]);
}
