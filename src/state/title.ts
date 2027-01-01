/** The tab's title: the page, with the session's clock ahead of it while one is on. */
import { useEffect } from 'preact/hooks';

let page = '';
let clock: string | null = null;

const write = () => {
  if (page) document.title = clock === null ? page : `${clock} · ${page}`;
};

export function setPageTitle(next: string) {
  page = next;
  write();
}

export function useTitleClock(next: string | null) {
  useEffect(() => {
    clock = next;
    write();
  }, [next]);
}
