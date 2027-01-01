import { STORAGE_ID } from './i18n/storage';

const KEY = `${STORAGE_ID}-reloaded`;

/**
 * A new deploy removes the files an open page would still ask for, and a browser keeps a failed
 * import failed until a reload. So reload, once per build: if that didn't help, the error is shown.
 * Never offline, where a reload would swap a working app for the browser's error page.
 */
export function reloadForMissingPart() {
  if (!navigator.onLine) return;
  try {
    // The file this runs from is named after its contents, so it tells builds apart.
    if (sessionStorage.getItem(KEY) === import.meta.url) return;
    sessionStorage.setItem(KEY, import.meta.url);
  } catch {
    // Without storage nothing would stop a reload loop.
    return;
  }
  location.reload();
}
