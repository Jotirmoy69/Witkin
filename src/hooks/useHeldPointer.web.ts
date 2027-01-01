/**
 * Keeps the mouse with the list while a song is dragged. The browser gives it to the
 * row that was pressed, and takes it away when that row moves to another place.
 */

import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react';
import type { View } from 'react-native';

export function useHeldPointer(view: RefObject<View | null>, dragging: boolean) {
  const pointer = useRef<number | null>(null);

  useEffect(() => {
    const list = view.current as unknown as HTMLElement | null;
    if (!list) return;
    const down = (event: PointerEvent) => {
      pointer.current = event.pointerId;
    };
    // The gesture would take the row losing the mouse for the end of the drag.
    const lost = (event: PointerEvent) => {
      if (event.target !== list && list.hasPointerCapture(event.pointerId)) event.stopPropagation();
    };
    list.addEventListener('pointerdown', down, true);
    list.addEventListener('lostpointercapture', lost, true);
    return () => {
      list.removeEventListener('pointerdown', down, true);
      list.removeEventListener('lostpointercapture', lost, true);
    };
  }, [view]);

  useLayoutEffect(() => {
    const list = view.current as unknown as HTMLElement | null;
    if (!dragging || !list || pointer.current === null) return;
    try {
      list.setPointerCapture(pointer.current);
    } catch {
      // Let go of already, in the moment before this ran.
      pointer.current = null;
    }
  }, [view, dragging]);
}
