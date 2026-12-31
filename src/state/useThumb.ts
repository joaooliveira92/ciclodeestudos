import { useCallback, useLayoutEffect, useRef } from 'preact/hooks';

/**
 * A highlight that slides to whichever descendant carries `data-thumb`. The element needs the
 * `thumbed` class, which draws it (see `motion.css`). `place` is for marks set outside a render.
 */
export function useThumb<T extends HTMLElement>() {
  const ref = useRef<T>(null);

  const place = useCallback(() => {
    const box = ref.current;
    if (!box) return;
    const item = box.querySelector<HTMLElement>('[data-thumb]');
    // Nothing marked, or not laid out (the other breakpoint's copy): no highlight, no glide from it.
    if (!item?.offsetWidth) {
      delete box.dataset.placed;
      return;
    }
    // Layout offsets, which a press or an entrance in progress doesn't distort as a rect would.
    let x = 0;
    let y = 0;
    for (let node: HTMLElement | null = item; node && node !== box; node = node.offsetParent as HTMLElement | null) {
      x += node.offsetLeft;
      y += node.offsetTop;
    }
    box.style.setProperty('--thumb-x', `${x}px`);
    box.style.setProperty('--thumb-y', `${y}px`);
    box.style.setProperty('--thumb-w', `${item.offsetWidth}px`);
    box.style.setProperty('--thumb-h', `${item.offsetHeight}px`);
    box.dataset.placed = '';
  }, []);

  // Looked up on every render: an empty state may stand where the element will be.
  useLayoutEffect(() => {
    const box = ref.current;
    if (!box) return;
    place();
    const observer = new ResizeObserver(place);
    observer.observe(box);
    return () => observer.disconnect();
  });

  return { ref, place };
}
