import { GripVertical } from 'lucide-react-native';
import { useMemo } from 'react';
import { View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { runOnJS } from 'react-native-reanimated';

import { colors, rounded, spacing } from '@/design/tokens';

export interface SortableHandleProps {
  label: string;
  onDragStart: () => void;
  onDragMove: (translationY: number) => void;
  onDragEnd: () => void;
}

export function SortableHandle({ label, onDragStart, onDragMove, onDragEnd }: SortableHandleProps) {
  const gesture = useMemo(
    () =>
      Gesture.Pan()
        .activateAfterLongPress(320)
        .onStart(() => runOnJS(onDragStart)())
        .onUpdate((event) => runOnJS(onDragMove)(event.translationY))
        .onFinalize(() => runOnJS(onDragEnd)()),
    [onDragEnd, onDragMove, onDragStart],
  );

  return (
    <GestureDetector gesture={gesture}>
      <View
        accessible
        accessibilityRole="button"
        accessibilityLabel={label}
        style={{
          width: 36,
          height: 40,
          borderRadius: rounded.sm,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: colors.surfaceStrong,
          marginRight: spacing.xs,
        }}>
        <GripVertical size={18} color={colors.body} />
      </View>
    </GestureDetector>
  );
}

export default SortableHandle;