/** The countdown's alarm, synthesized so that it works offline and needs no file. */
let context: AudioContext | null = null;

/** A browser only lets sound start from a click or a key, so this is called from one, long before the alarm. */
export function unlockAlarm() {
  try {
    context ??= new AudioContext();
    void context.resume();
  } catch {
    // Without sound the bar still says that the block ended.
  }
}

/** Three short beeps. False while the browser doesn't let sound play. */
function beep() {
  if (context?.state !== 'running') return false;
  for (const at of [0, 0.3, 0.6]) {
    const start = context.currentTime + at;
    const tone = context.createOscillator();
    const volume = context.createGain();
    tone.frequency.value = 880;
    volume.gain.setValueAtTime(0.25, start);
    volume.gain.exponentialRampToValueAtTime(0.001, start + 0.2);
    tone.connect(volume).connect(context.destination);
    tone.start(start);
    tone.stop(start + 0.2);
  }
  return true;
}

/** Beeps every two seconds, for a minute of sound at most. Returns what stops it. */
export function ring() {
  let left = 30;
  const once = () => {
    if (beep() && --left === 0) clearInterval(timer);
  };
  const timer = setInterval(once, 2000);
  once();
  return () => clearInterval(timer);
}
