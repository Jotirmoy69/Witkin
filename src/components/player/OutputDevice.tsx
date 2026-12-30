/** OutputDevice — the Bluetooth icon and device name, as shown under the song. */

import { fonts } from '@/design/tokens';
import { Bluetooth } from 'lucide-react-native';
import { View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { Text } from '@/components/ui/Text';
import { colors } from '@/design/tokens';

export function OutputDevice({ name, size = 12 }: { name: string; size?: number }) {
  return (
    <Animated.View entering={FadeIn.duration(250)} style={{ flexDirection: 'row', alignItems: 'center', gap: 3, flexShrink: 1 }}>
      <Bluetooth size={size} color={colors.ink} strokeWidth={2.5} />
      <View style={{ flexShrink: 1 }}>
        <Text variant="caption" color="ink" numberOfLines={1} style={{ fontFamily: fonts.interSemiBold }} accessibilityLabel={`Playing on ${name}`}>
          {name}
        </Text>
      </View>
    </Animated.View>
  );
}
