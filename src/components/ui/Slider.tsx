/**
 * Slider — a horizontal value slider (0..max) for volume. Thin wrapper over
 * ProgressBar's interaction model with a leading icon slot.
 */

import { View } from 'react-native';

import { ProgressBar } from '@/components/ui/ProgressBar';
import { colors } from '@/design/tokens';

export interface SliderProps {
  /** current value */
  value: number;
  /** maximum value (default 100) */
  max?: number;
  onChange: (value: number) => void;
  icon?: React.ReactNode;
  color?: string;
}

export function Slider({ value, max = 100, onChange, icon, color = colors.ink }: SliderProps) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      {icon}
      <View style={{ flex: 1 }}>
        <ProgressBar
          progress={value / max}
          onSeek={(f) => onChange(Math.round(f * max))}
          showThumb
          color={color}
        />
      </View>
    </View>
  );
}

export default Slider;
