/** Wakes the page when a countdown ends: a background tab delays its own timers by up to a minute. */
let timer: ReturnType<typeof setTimeout> | undefined;

self.onmessage = ({ data }: MessageEvent<number>) => {
  clearTimeout(timer);
  timer = setTimeout(() => self.postMessage(null), data);
};
