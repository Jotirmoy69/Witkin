/** The gap between two panels, which can be dragged. A line shows when it is pointed at. */

import { View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';

import { useHover } from '@/components/desktop/useHover';
import { colors, rounded } from '@/design/tokens';
import { desktopStyle, SHELL } from '@/desktop/shell';

export function ResizeHandle({ label, side, start, onDrag, onEnd }: {
  label: string;
  /** The edge of the panel it sits on. */
  side: 'left' | 'right';
  /** The panel's width when the drag begins. */
  start: () => number;
  onDrag: (width: number) => void;
  onEnd: () => void;
}) {
  const { hover, handlers } = useHover();
  /** The panel's edge less the pointer, so the edge stays where it was picked up. */
  const grip = useSharedValue(0);
  const along = (x: number) => (side === 'right' ? x : -x);
  const line = useAnimatedStyle(() => ({ opacity: hover.get() * 0.35 }));

  const pan = Gesture.Pan()
    .runOnJS(true)
    .minDistance(1)
    .onBegin((e) => grip.set(start() - along(e.absoluteX)))
    .onUpdate((e) => onDrag(grip.get() + along(e.absoluteX)))
    .onEnd(onEnd);

  return (
    <GestureDetector gesture={pan}>
      <View
        {...handlers}
        accessibilityLabel={label}
        style={[{ position: 'absolute', top: 0, bottom: 0, [side]: -SHELL.gap, width: SHELL.gap, alignItems: 'center', paddingVertical: SHELL.radius }, desktopStyle({ cursor: 'col-resize' })]}>
        <Animated.View style={[{ flex: 1, width: 2, borderRadius: rounded.pill, backgroundColor: colors.ink }, line]} />
      </View>
    </GestureDetector>
  );
}
