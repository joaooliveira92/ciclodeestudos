import { useState } from 'preact/hooks';

/**
 * Reordering a list by dragging with a mouse: whether a drag is on, and the
 * props of the item `id`. A finger's long press already opens
 * the item's menu, which moves it up and down, so a touch screen gets no dragging.
 */
export function useDragOrder(ids: number[], onMove: (id: number, over: number) => void) {
  const [dragged, setDragged] = useState<number | null>(null);
  const [over, setOver] = useState<number | null>(null);
  const draggable = matchMedia('(pointer: fine)').matches;
  const end = () => {
    setDragged(null);
    setOver(null);
  };

  const item = (id: number) => ({
    draggable,
    // The moved item takes the place of the one under it, so it lands past it on the way down.
    'data-drop': dragged !== null && over === id && dragged !== id ? (ids.indexOf(dragged) < ids.indexOf(id) ? 'after' : 'before') : undefined,
    'data-dragged': dragged === id ? true : undefined,
    onDragStart: (e: DragEvent) => {
      // Firefox starts no drag without data.
      e.dataTransfer!.setData('text/plain', '');
      e.dataTransfer!.effectAllowed = 'move';
      setDragged(id);
    },
    onDragOver: (e: DragEvent) => {
      // Files or text dragged in from elsewhere are not a move.
      if (dragged === null) return;
      e.preventDefault();
      setOver(id);
    },
    onDrop: (e: DragEvent) => {
      if (dragged === null) return;
      e.preventDefault();
      if (dragged !== id) onMove(dragged, id);
      end();
    },
    onDragEnd: end,
  });

  return { dragging: dragged !== null, item };
}
