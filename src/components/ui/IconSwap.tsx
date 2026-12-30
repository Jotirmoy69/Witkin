/** IconSwap — pops the new icon in when `id` changes (play ↔ pause, repeat). */

import Animated, { LayoutAnimationConfig, ZoomIn } from 'react-native-reanimated';

export function IconSwap({ id, children }: { id: string; children: React.ReactNode }) {
  return (
    <LayoutAnimationConfig skipEntering>
      <Animated.View key={id} entering={ZoomIn.duration(160)}>
        {children}
      </Animated.View>
    </LayoutAnimationConfig>
  );
}
