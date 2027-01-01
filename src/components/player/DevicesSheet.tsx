/** DevicesSheet — the listener's devices, and where the music should play. */

import { MonitorSpeaker, Smartphone } from 'lucide-react-native';
import { Pressable, View } from 'react-native';

import { EqualizerBars } from '@/components/desktop/EqualizerBars';
import { Sheet } from '@/components/ui/Sheet';
import { Text } from '@/components/ui/Text';
import { colors, rounded, spacing } from '@/design/tokens';
import { haptics } from '@/lib/haptics';
import { deviceKind, deviceName } from '@/lib/thisDevice';
import { useDevicesStore } from '@/store/devicesStore';
import { useOutputStore, type Device } from '@/store/outputStore';
import { usePlayerStore } from '@/store/playerStore';

export function DevicesSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const others = useDevicesStore((s) => s.others);
  const moveTo = useDevicesStore((s) => s.moveTo);
  const elsewhere = useOutputStore((s) => s.elsewhere);

  const choose = (device: Device | null, current: boolean) => {
    haptics.impact();
    if (!current) moveTo(device);
    onClose();
  };

  return (
    <Sheet visible={visible} onClose={onClose} tone="dark">
      <View style={{ padding: spacing.xs, gap: 2 }}>
        <Text variant="titleSm" color="onDark" style={{ paddingHorizontal: spacing.sm, paddingVertical: spacing.xs }}>
          Play on
        </Text>
        <DeviceRow
          name={deviceKind === 'computer' ? 'This computer' : 'This phone'}
          detail={deviceName}
          kind={deviceKind}
          current={!elsewhere}
          onPress={() => choose(null, !elsewhere)}
        />
        {others.map((device) => (
          <DeviceRow
            key={device.id}
            name={device.name}
            detail={device.kind === 'computer' ? 'Computer' : 'Phone'}
            kind={device.kind}
            current={elsewhere?.id === device.id}
            onPress={() => choose(device, elsewhere?.id === device.id)}
          />
        ))}
        {others.length === 0 ? (
          <Text variant="caption" color="onDark" style={{ paddingHorizontal: spacing.sm, paddingVertical: spacing.xs, opacity: 0.65 }}>
            Open Witkins on another device with the same account to see it here.
          </Text>
        ) : null}
      </View>
    </Sheet>
  );
}

interface DeviceRowProps {
  name: string;
  detail: string;
  kind: Device['kind'];
  current: boolean;
  onPress: () => void;
}

function DeviceRow({ name, detail, kind, current, onPress }: DeviceRowProps) {
  const playing = usePlayerStore((s) => s.isPlaying);
  const Icon = kind === 'computer' ? MonitorSpeaker : Smartphone;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Play on ${name}`}
      accessibilityState={{ selected: current }}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: 56,
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.sm,
        paddingHorizontal: spacing.sm,
        borderRadius: rounded.md,
        opacity: pressed ? 0.6 : 1,
      })}>
      <Icon size={22} color={colors.onDark} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text variant="titleSm" color="onDark" numberOfLines={1}>
          {name}
        </Text>
        <Text variant="caption" color="onDark" numberOfLines={1} style={{ opacity: 0.65 }}>
          {current ? 'Playing here' : detail}
        </Text>
      </View>
      {current ? <EqualizerBars playing={playing} color={colors.onDark} /> : null}
    </Pressable>
  );
}
