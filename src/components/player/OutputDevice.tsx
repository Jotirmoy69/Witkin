/** OutputDevice — the name of the Bluetooth device, or other device of the listener, that plays. */

import { fonts } from '@/design/tokens';
import { Bluetooth, MonitorSpeaker } from 'lucide-react-native';
import { View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { Text } from '@/components/ui/Text';
import { colors } from '@/design/tokens';

export function OutputDevice({ name, size = 12, remote }: { name: string; size?: number; remote?: boolean }) {
  const Icon = remote ? MonitorSpeaker : Bluetooth;
  return (
    <Animated.View entering={FadeIn.duration(250)} style={{ flexDirection: 'row', alignItems: 'center', gap: 3, flexShrink: 1 }}>
      <Icon size={size} color={colors.ink} strokeWidth={2.5} />
      <View style={{ flexShrink: 1 }}>
        <Text variant="caption" color="ink" numberOfLines={1} style={{ fontFamily: fonts.interSemiBold }} accessibilityLabel={`Playing on ${name}`}>
          {name}
        </Text>
      </View>
    </Animated.View>
  );
}
