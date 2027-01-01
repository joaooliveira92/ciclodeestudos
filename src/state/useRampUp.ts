import { useEffect, useRef } from 'preact/hooks';
import type { AppState } from '../db/types';
import { formatDecimal } from '../domain/format';
import { rampStep } from '../domain/onboarding';
import { messages } from '../i18n/locale';
import en from '../locales/en-US/state/useRampUp';
import pt from '../locales/pt-BR/state/useRampUp';
import { toast } from './toast';

const msg = messages(en, pt);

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
