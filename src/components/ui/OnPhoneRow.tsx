/** The way into "On this phone" from the Library. Opening it is what asks for access. */

import { router, type Href } from 'expo-router';
import { View } from 'react-native';
import { ChevronRight, Smartphone } from 'lucide-react-native';

import { PressableScale } from '@/components/ui/PressableScale';
import { Text } from '@/components/ui/Text';
import { colors, rounded, shadows, spacing } from '@/design/tokens';

export function OnPhoneRow() {
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel="On this phone"
      onPress={() => router.navigate('/on-phone' as Href)}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.sm,
        marginTop: spacing.base,
        padding: spacing.base,
        borderRadius: rounded.card,
        backgroundColor: colors.surfaceCard,
        borderWidth: 0.5,
        borderColor: colors.hairlineStrong,
        ...shadows.card,
      }}>
      <Smartphone size={22} color={colors.ink} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text variant="titleSm" color="ink" numberOfLines={1}>
          On this phone
        </Text>
        <Text variant="caption" color="muted" numberOfLines={1}>
          Play the audio files you already have
        </Text>
      </View>
      <ChevronRight size={20} color={colors.muted} />
    </PressableScale>
  );
}
