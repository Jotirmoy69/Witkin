/**
 * Artwork — album/song/playlist cover image with graceful fallback. expo-image
 * gives caching + fast decode on native and web alike.
 */

import { Image } from 'expo-image';
import { View } from 'react-native';
import { Disc3 } from 'lucide-react-native';

import { colors } from '@/design/tokens';

export interface ArtworkProps {
  uri?: string;
  size: number;
  radius?: number;
}

export function Artwork({ uri, size, radius = 12 }: ArtworkProps) {
  if (!uri) {
    return (
      <View
        style={{
          width: size,
          height: size,
          borderRadius: radius,
          backgroundColor: colors.surfaceStrong,
          alignItems: 'center',
          justifyContent: 'center',
        }}>
        <Disc3 size={size * 0.4} color={colors.mutedSoft} />
      </View>
    );
  }
  return (
    <Image
      source={{ uri }}
      style={{ width: size, height: size, borderRadius: radius, backgroundColor: colors.surfaceStrong }}
      contentFit="cover"
      transition={200}
    />
  );
}

export default Artwork;
