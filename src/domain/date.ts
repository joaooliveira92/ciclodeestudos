/** Dates are stored as ISO `YYYY-MM-DD` and shown as `DD/MM/AAAA`. String handling avoids timezone shifts. */

export function formatDate(iso: string | null): string {
  if (iso === null) return '';
  const [year, month, day] = iso.split('-');
  return `${day}/${month}/${year}`;
}

/** Returns ISO, null for an empty field, or undefined to revert. Accepts `DD/MM/AAAA` or `DDMMAAAA`. */
export function commitDate(raw: string): string | null | undefined {
  const text = raw.trim();
  if (text === '') return null;
  const match = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(text) ?? /^(\d{2})(\d{2})(\d{4})$/.exec(text);
  if (!match) return undefined;
  const [day, month, year] = match.slice(1).map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  const exists = date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
  if (year < 1900 || !exists) return undefined;
  return date.toISOString().slice(0, 10);
}

// Built once: constructing a formatter costs far more than using one.
const saoPaulo = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/Sao_Paulo',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

export function todayInSaoPaulo(now = new Date()): string {
  const parts = saoPaulo.formatToParts(now);
  const get = (type: string) => parts.find((p) => p.type === type)!.value;
  return `${get('year')}-${get('month')}-${get('day')}`;
}
