/** On phones: where the music plays, under the controls. Only there while another device is on. */

import { MonitorSpeaker } from 'lucide-react-native';
import { useState } from 'react';
import Animated, { FadeIn } from 'react-native-reanimated';

import { DevicesSheet } from '@/components/player/DevicesSheet';
import { PressableScale } from '@/components/ui/PressableScale';
import { Text } from '@/components/ui/Text';
import { colors, fonts } from '@/design/tokens';
import { deviceKind } from '@/lib/thisDevice';
import { useDevicesStore } from '@/store/devicesStore';
import { useOutputStore } from '@/store/outputStore';

export function DevicesButton() {
  const others = useDevicesStore((s) => s.others.length);
  const elsewhere = useOutputStore((s) => s.elsewhere);
  const [open, setOpen] = useState(false);
  if (!others && !elsewhere) return null;

  const label = elsewhere?.name ?? (deviceKind === 'computer' ? 'This computer' : 'This phone');
  return (
    <Animated.View entering={FadeIn.duration(250)} style={{ flexShrink: 1 }}>
      <PressableScale
        accessibilityRole="button"
        accessibilityLabel={`Playing on ${label}. Choose a device`}
        hitSlop={14}
        onPress={() => setOpen(true)}
        style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
        <MonitorSpeaker size={15} color={colors.ink} />
        <Text variant="caption" color="ink" numberOfLines={1} style={{ fontFamily: fonts.interSemiBold, flexShrink: 1 }}>
          {label}
        </Text>
      </PressableScale>
      <DevicesSheet visible={open} onClose={() => setOpen(false)} />
    </Animated.View>
  );
}
