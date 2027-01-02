import { useLayoutEffect, useRef } from 'preact/hooks';

/**
 * Keeps the current link of a row that scrolls sideways inside it: opening a page by address or
 * shortcut can leave its link out of sight on a narrow screen.
 */
export function useCurrentInView(current: string) {
  const row = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const link = row.current?.querySelector('[aria-current]');
    if (!link) return;
    const seen = row.current!.getBoundingClientRect();
    const { left, right } = link.getBoundingClientRect();
    row.current!.scrollLeft += Math.max(0, right - seen.right) + Math.min(0, left - seen.left);
  }, [current]);
  return row;
}
