/** Pointer-over, as a value to animate with and as a flag to render with. */

import { useMemo, useState } from 'react';
import { useSharedValue, withTiming } from 'react-native-reanimated';

import { timings } from '@/design/motion';
import { isDesktop } from '@/desktop/bridge';

export function useHover() {
  const hover = useSharedValue(0);
  const [over, setOver] = useState(false);

  // On a wrapper rather than the button: a button inside another takes its hover away.
  const handlers = useMemo(
    () => {
      const enter = () => {
        hover.set(withTiming(1, timings.press));
        setOver(true);
      };
      const leave = () => {
        hover.set(withTiming(0, timings.fade));
        setOver(false);
      };
      const pointed = { onPointerEnter: enter, onPointerLeave: leave };
      if (!isDesktop) return pointed;
      // The Tab key reaches what only shows under the pointer, so it has to show then too.
      const focused = {
        onFocus: (event: { target: unknown }) => {
          if ((event.target as HTMLElement).matches(':focus-visible')) enter();
        },
        onBlur: (event: { currentTarget: unknown; relatedTarget?: unknown }) => {
          const box = event.currentTarget as HTMLElement;
          if (!box.contains(event.relatedTarget as Node | null) && !box.matches(':hover')) leave();
        },
      };
      return { ...pointed, ...(focused as object) };
    },
    [hover],
  );

  return { hover, over, handlers };
}

/** A mouse does not scroll by pressing, so a press shows at once; React Native's types do not know this one. */
export const AT_ONCE = (isDesktop ? { delayPressIn: 0 } : null) as object | null;

/** Without a mouse, what would wait for one to point at it is simply shown. */
export const touch = !isDesktop;

/** Right-click, which React Native has no name for. */
export const onRightClick = (open: () => void) =>
  ({
    onContextMenu: (event: { preventDefault: () => void }) => {
      event.preventDefault();
      open();
    },
  }) as object;
