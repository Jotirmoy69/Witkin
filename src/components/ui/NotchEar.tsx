/** The small curve where a MacBook's notch meets the top edge of the screen. */

import Svg, { Path } from 'react-native-svg';

export const EAR = 8;

export function NotchEar({ side, color }: { side: 'left' | 'right'; color: string }) {
  return (
    <Svg width={EAR} height={EAR} style={{ transform: [{ scaleX: side === 'left' ? 1 : -1 }] }}>
      <Path d={`M0 0 H${EAR} V${EAR} A${EAR} ${EAR} 0 0 0 0 0 Z`} fill={color} />
    </Svg>
  );
}
