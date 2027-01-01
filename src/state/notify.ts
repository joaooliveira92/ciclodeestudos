/** The notification that the countdown ended, for a student who is not looking at the page. */
import { messages } from '../i18n/locale';
import en from '../locales/en-US/state/notify';
import pt from '../locales/pt-BR/state/notify';
import { STORAGE_ID } from '../i18n/storage';

const msg = messages(en, pt);

const TAG = `${STORAGE_ID}.countdown`;

const allowed = () => typeof Notification !== 'undefined' && Notification.permission === 'granted';

/** A browser only shows the question in answer to a click, so this is called from the one that starts a countdown. */
export function askToNotify() {
  if (typeof Notification === 'undefined' || Notification.permission !== 'default') return;
  void Promise.resolve(Notification.requestPermission()).catch(() => {});
}

export function notifyCountdownEnd() {
  if (!allowed()) return;
  const options = { tag: TAG, body: msg.body, icon: '/icon-192.png' };
  // Android only takes notifications from a service worker. The development server has none.
  void navigator.serviceWorker
    ?.getRegistration()
    .then((registration) => (registration ? registration.showNotification(msg.title, options) : void new Notification(msg.title, options)))
    .catch(() => {
      // The alarm and the bar still say that the block ended.
    });
}

export function dismissCountdownNotice() {
  if (!allowed()) return;
  void navigator.serviceWorker
    ?.getRegistration()
    .then(async (registration) => (await registration?.getNotifications({ tag: TAG }))?.forEach((shown) => shown.close()))
    .catch(() => {});
}
