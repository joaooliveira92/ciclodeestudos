import { useLayoutEffect, useRef } from 'preact/hooks';

/** Children marked `data-flip` glide from where they were to where a render put them. */
export function useFlip<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const tops = useRef(new Map<string, number>());

  useLayoutEffect(() => {
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const next = new Map<string, number>();
    for (const child of ref.current?.querySelectorAll<HTMLElement>(':scope > [data-flip]') ?? []) {
      const key = child.dataset.flip!;
      const top = child.offsetTop;
      const before = tops.current.get(key);
      next.set(key, top);
      if (!reduced && before !== undefined && before !== top) {
        child.animate([{ translate: `0 ${before - top}px` }, { translate: '0 0' }], {
          duration: 420,
          easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
        });
      }
    }
    tops.current = next;
  });

  return ref;
}
