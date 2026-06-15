/**
 * GlassSurface — translucent elevated container used by the tab bar, mini
 * player, and sheets. Universal (no native-only blur dependency so web matches).
 */

import { View, type ViewProps } from 'react-native';

import { colors } from '@/design/tokens';

export interface GlassSurfaceProps extends ViewProps {
  radius?: number;
  tint?: 'default' | 'strong';
}

export function GlassSurface({ radius = 24, tint = 'default', style, ...rest }: GlassSurfaceProps) {
  return (
    <View
      style={[
        {
          backgroundColor: tint === 'strong' ? 'rgba(24,24,27,0.92)' : 'rgba(18,18,21,0.86)',
          borderRadius: radius,
          borderWidth: 1,
          borderColor: colors.hairline,
          overflow: 'hidden',
        },
        style,
      ]}
      {...rest}
    />
  );
}

export default GlassSurface;
