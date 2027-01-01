/** ProfilePhoto — the listener's Google picture, or their initials without one. */

import { Image } from 'expo-image';
import { useState } from 'react';
import { View } from 'react-native';

import { Text } from '@/components/ui/Text';
import { colors } from '@/design/tokens';
import { useAccountStore } from '@/store/accountStore';
import { useStudioStore } from '@/store/studioStore';

/** The signed-in Google name and picture, else what was typed in settings. */
export function useProfile() {
  const name = useAccountStore((s) => (s.email ? s.name : null));
  const photo = useAccountStore((s) => (s.email ? s.photo : null));
  const profile = useStudioStore((s) => s.profile);
  const initials = name
    ?.split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase())
    .join('');
  return { name: name || profile.username, photo, initials: initials || profile.avatarSeed };
}

export function ProfilePhoto({ size, background = colors.canvasDeep }: { size: number; background?: string }) {
  const { photo, initials } = useProfile();
  const [failed, setFailed] = useState<string | null>(null);

  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: background,
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
      }}>
      <Text variant="titleMd" color={background === colors.accent ? 'onPrimary' : 'onDark'}>
        {initials}
      </Text>
      {photo && photo !== failed ? (
        <Image
          source={{ uri: photo }}
          contentFit="cover"
          onError={() => setFailed(photo)}
          style={{ position: 'absolute', width: size, height: size, borderRadius: size / 2 }}
        />
      ) : null}
    </View>
  );
}
