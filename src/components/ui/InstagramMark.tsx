/** The Instagram glyph, drawn here because the icon set carries no brand marks. */

import Svg, { Circle, Rect } from 'react-native-svg';

export function InstagramMark({ size = 15, color }: { size?: number; color: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 187 187">
      <Rect x={8} y={8} width={171} height={171} rx={50} stroke={color} strokeWidth={15} fill="none" />
      <Circle cx={93.5} cy={93.5} r={39} stroke={color} strokeWidth={15} fill="none" />
      <Circle cx={144} cy={44} r={12} fill={color} />
    </Svg>
  );
}
