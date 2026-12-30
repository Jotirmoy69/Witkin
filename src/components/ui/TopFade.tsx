/** A scroll edge: content dissolves under the status bar instead of colliding with the clock. */

import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors } from '@/design/tokens';

export function TopFade() {
  const insets = useSafeAreaInsets();
  const height = Math.max(insets.top, StatusBar.currentHeight ?? 0) + 14;

  return (
    <LinearGradient
      pointerEvents="none"
      colors={[colors.canvas, colors.canvas, `${colors.canvas}00`]}
      locations={[0, 0.6, 1]}
      style={{ position: 'absolute', top: 0, left: 0, right: 0, height }}
    />
  );
}

export default TopFade;
