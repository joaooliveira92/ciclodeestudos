/** How the commands find their way around the page. */
const FOCUSABLE = 'a[href], button:not(:disabled), input:not([type=hidden], [type=file], :disabled), textarea, select, summary, [tabindex="0"]';

export const visible = (el: Element) => el.getClientRects().length > 0 && !el.closest('[inert]') && getComputedStyle(el).visibility !== 'hidden';

export const all = (selector: string, scope: ParentNode = document) => [...scope.querySelectorAll<HTMLElement>(selector)].filter(visible);

export const focusables = (scope: ParentNode) => all(FOCUSABLE, scope);

/** Whether keys typed here are text. */
export function typing(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable || target.matches('textarea, select')) return true;
  return target.matches('input:not([type=checkbox], [type=radio], [type=range], [type=button], [type=file])');
}

/** The dialog, menu or list that is open over the page, the last one opened. */
export const overlay = () =>
  all('dialog[open], [role=dialog], [role=alertdialog], [role=menu], [role=listbox]')
    // One fading out no longer takes the keys.
    .filter((el) => !el.matches('[data-closed], [data-ending-style]'))
    .at(-1) ?? null;

export const currentRow = () => (document.activeElement as HTMLElement | null)?.closest<HTMLElement>('[data-row]') ?? null;

export function focusRow(row: HTMLElement) {
  row.focus({ preventScroll: true });
  row.scrollIntoView({ block: 'nearest' });
}

/** `step` rows from the selected one; without one, the first on screen. False when the page has no rows. */
export function moveRow(step: number) {
  const rows = all('[data-row]');
  if (rows.length === 0) return false;
  const at = rows.indexOf(currentRow()!);
  const onScreen = rows.findIndex((row) => row.getBoundingClientRect().top >= 56);
  focusRow(rows[at < 0 ? Math.max(0, onScreen) : Math.max(0, Math.min(rows.length - 1, at + step))]);
  return true;
}

/** Along the controls of the selected row. */
export function moveInRow(step: number) {
  const row = currentRow();
  if (!row) return;
  const controls = focusables(row);
  const at = controls.indexOf(document.activeElement as HTMLElement);
  controls[at < 0 ? (step > 0 ? 0 : controls.length - 1) : Math.max(0, Math.min(controls.length - 1, at + step))]?.focus();
}
