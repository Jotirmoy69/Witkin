/** A cover that fades into the next one when the song changes, instead of blinking. */

import { View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';

import { Artwork } from '@/components/ui/Artwork';
import { shadows } from '@/design/tokens';

export function SongCover({ id, uri, size, radius, lifted }: { id: string; uri: string; size: number; radius: number; lifted?: boolean }) {
  return (
    <View style={{ width: size, height: size, borderRadius: radius, ...(lifted ? shadows.card : null) }}>
      <Animated.View key={id} entering={FadeIn.duration(280)} exiting={FadeOut.duration(280)} style={{ position: 'absolute' }}>
        <Artwork uri={uri} size={size} radius={radius} />
      </Animated.View>
    </View>
  );
}
