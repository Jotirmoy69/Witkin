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
    () => ({
      onPointerEnter: () => {
        hover.set(withTiming(1, timings.press));
        setOver(true);
      },
      onPointerLeave: () => {
        hover.set(withTiming(0, timings.fade));
        setOver(false);
      },
    }),
    [hover],
  );

  return { hover, over, handlers };
}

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
