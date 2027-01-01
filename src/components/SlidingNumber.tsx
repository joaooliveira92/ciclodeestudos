/** A number whose digits roll to their new value, like an odometer. */
import { Fragment } from 'preact';
import { localized } from '../i18n/locale';
import { useLayoutEffect, useRef, useState } from 'preact/hooks';

/** Numbers as `format.ts` writes them: grouped by thousands, with the language's two separators. */
const numbers = localized((locale) => {
  const parts = new Intl.NumberFormat(locale).formatToParts(1000.5);
  const group = parts.find((part) => part.type === 'group')!.value;
  const decimal = parts.find((part) => part.type === 'decimal')!.value;
  return {
    decimal,
    pattern: new RegExp(`(\\d+(?:\\${group}\\d{3})*(?:\\${decimal}\\d+)?)`),
    valueOf: (number: string) => Number(number.replaceAll(group, '').replace(decimal, '.')),
  };
});
const FACES = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];

const canRoll = () =>
  CSS.supports('translate', '0 calc(mod(1, 1) * 1px)') && !matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * One wheel. At rest it is only its character; the reel of ten faces exists while it turns.
 * `up` follows the whole number, so 19 → 20 turns the 9 forward to 0 instead of back through 8.
 */
function Digit({ digit, up, enter }: { digit: number; up: boolean; enter: boolean }) {
  const previous = useRef(enter ? 0 : digit);
  const [reel, setReel] = useState<{ at: number; to: number } | null>(null);
  const element = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    const from = previous.current;
    previous.current = digit;
    const steps = up ? (digit - from + 10) % 10 : -((from - digit + 10) % 10);
    if (!steps || !canRoll()) return setReel(null);
    // A wheel already turning carries on from where it is.
    setReel((now) => (now ? { at: now.to + steps, to: now.to + steps } : { at: from, to: from + steps }));
  }, [digit]);

  useLayoutEffect(() => {
    if (!reel || reel.at === reel.to) return;
    // The starting face has to be styled before there is anything to turn from.
    void element.current!.offsetWidth;
    setReel({ at: reel.to, to: reel.to });
  }, [reel]);

  return (
    <span ref={element} class={reel ? 'digit digit-rolling' : 'digit'}>
      {digit}
      {reel && (
        <span class="digit-reel" aria-hidden="true" style={{ '--roll': reel.at }} onTransitionEnd={() => setReel(null)}>
          {FACES.map((face) => (
            <i key={face} data-face={face} style={{ '--face': face }} />
          ))}
        </span>
      )}
    </span>
  );
}

/** Takes the text already formatted; whatever isn't a digit is shown as it is. */
export function SlidingNumber({ value }: { value: string | number }) {
  const text = String(value);
  const { decimal, pattern, valueOf } = numbers();
  const parts = text.split(pattern);
  const mounted = useRef(false);
  const last = useRef({ text, numbers: parts.filter((_, i) => i % 2).map(valueOf), up: [] as boolean[] });

  if (last.current.text !== text) {
    const numbers = parts.filter((_, i) => i % 2).map(valueOf);
    const up = numbers.map((n, i) => (n === last.current.numbers[i] ? (last.current.up[i] ?? true) : n > (last.current.numbers[i] ?? 0)));
    last.current = { text, numbers, up };
  }
  useLayoutEffect(() => {
    mounted.current = true;
  }, []);

  // One element, so that a flex parent's gap can't fall between the digits.
  return (
    <span>
      {parts.map((part, i) => {
        if (i % 2 === 0) return <Fragment key={`text${i}`}>{part}</Fragment>;
        const number = (i - 1) / 2;
        const separator = part.indexOf(decimal);
        const whole = separator < 0 ? part.length : separator;
        return (
          <Fragment key={`number${number}`}>
            {Array.from(part).map((char, at) => {
              // Counted from the decimal separator, so the units stay the units when a number grows.
              const key = at - whole;
              return char >= '0' && char <= '9' ? (
                <Digit key={key} digit={Number(char)} up={last.current.up[number] ?? true} enter={mounted.current} />
              ) : (
                <Fragment key={key}>{char}</Fragment>
              );
            })}
          </Fragment>
        );
      })}
    </span>
  );
}
