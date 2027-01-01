/** A scroll edge: content dissolves under the status bar instead of colliding with the clock. */

import { LinearGradient } from 'expo-linear-gradient';

import { colors } from '@/design/tokens';
import { useStatusBarRoom } from '@/hooks/useStatusBarRoom';

export function TopFade() {
  const height = useStatusBarRoom() + 14;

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
