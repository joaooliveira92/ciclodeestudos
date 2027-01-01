/** Wakes the page while a session runs: a background tab delays its own timers by up to a minute. */
let timer: ReturnType<typeof setTimeout> | undefined;

/** `after` asks for one call in that many milliseconds, `every` for one each time they pass. */
self.onmessage = ({ data }: MessageEvent<{ after: number } | { every: number }>) => {
  clearTimeout(timer);
  const wake = () => self.postMessage(null);
  timer = 'after' in data ? setTimeout(wake, data.after) : setInterval(wake, data.every);
};
