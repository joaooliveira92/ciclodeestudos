/** `f`, as in Vimium: a label on every control on screen; typing it activates the control. */
import { focusables, overlay, typing } from './dom';

const LETTERS = 'asdfghjkl';

/** Labels of one length, so that none is the start of another. */
export function labels(count: number) {
  let out = [''];
  while (out.length < count || out[0] === '') out = out.flatMap((start) => Array.from(LETTERS).map((letter) => start + letter));
  return out.slice(0, count);
}

export function showHints() {
  const onScreen = focusables(overlay() ?? document).filter((el) => {
    const { top, bottom, left, right } = el.getBoundingClientRect();
    if (bottom <= 0 || top >= innerHeight || right <= 0 || left >= innerWidth) return false;
    // Not behind the top bar, the timer or another layer.
    const hit = document.elementFromPoint(Math.max(0, left) + Math.min(right - left, 16) / 2, (Math.max(0, top) + Math.min(bottom, innerHeight)) / 2);
    return !hit || el.contains(hit) || hit.contains(el) || !!el.closest('label')?.contains(hit);
  });
  if (onScreen.length === 0) return;

  // In the top layer, so that it is over modal dialogs too. Inside one, or it would be inert to it.
  const layer = document.createElement('div');
  layer.className = 'hint-layer';
  layer.popover = 'manual';
  layer.setAttribute('aria-hidden', 'true');
  const hints = labels(onScreen.length).map((label, i) => {
    const mark = document.createElement('kbd');
    mark.className = 'hint';
    mark.dataset.hint = label;
    mark.textContent = label;
    const { top, left } = onScreen[i].getBoundingClientRect();
    mark.style.top = `${Math.max(0, top)}px`;
    mark.style.left = `${Math.max(0, left)}px`;
    layer.append(mark);
    return { label, mark, element: onScreen[i] };
  });
  (document.querySelector('dialog[open]') ?? document.body).append(layer);
  layer.showPopover();

  let typed = '';
  const stop = () => {
    layer.remove();
    removeEventListener('keydown', onKey, true);
    removeEventListener('scroll', stop, true);
    removeEventListener('pointerdown', stop, true);
    removeEventListener('resize', stop);
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Shift' || e.ctrlKey || e.metaKey || e.altKey) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    typed += e.key.toLowerCase();
    const left = hints.filter((h) => h.label.startsWith(typed));
    if (e.key === 'Escape' || left.length === 0) return stop();
    for (const h of hints) h.mark.hidden = !left.includes(h);
    if (left.length > 1 || left[0].label !== typed) return;
    stop();
    const { element } = left[0];
    element.focus();
    if (!typing(element)) element.click();
  };
  addEventListener('keydown', onKey, true);
  addEventListener('scroll', stop, true);
  addEventListener('pointerdown', stop, true);
  addEventListener('resize', stop);
}
