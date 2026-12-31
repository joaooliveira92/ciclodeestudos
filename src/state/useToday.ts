import { useEffect, useState } from 'preact/hooks';
import { todayInSaoPaulo } from '../domain/date';

/** Today's date, kept current while the app stays open past midnight. */
export function useToday() {
  const [today, setToday] = useState(todayInSaoPaulo);
  useEffect(() => {
    // The same date again renders nothing. Timers stop while a device sleeps, hence the second check.
    const check = () => setToday(todayInSaoPaulo());
    const timer = setInterval(check, 30_000);
    document.addEventListener('visibilitychange', check);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', check);
    };
  }, []);
  return today;
}
