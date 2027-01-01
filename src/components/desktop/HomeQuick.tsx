/** HomeQuick — shortcuts to liked songs and playlists, filled up with what was played last. */

import { router } from 'expo-router';
import { Heart } from 'lucide-react-native';
import { View } from 'react-native';

import { QUICK_HEIGHT, QuickTile } from '@/components/desktop/QuickTile';
import { Artwork } from '@/components/ui/Artwork';
import { colors, spacing } from '@/design/tokens';
import { useResponsive } from '@/hooks/useResponsive';
import { useLibraryStore } from '@/store/libraryStore';
import { useLikesStore } from '@/store/likesStore';
import { usePlayerStore } from '@/store/playerStore';
import type { Song } from '@/types';

interface Quick {
  id: string;
  title: string;
  art: React.ReactNode;
  songs: () => Song[];
  onOpen?: () => void;
}

const art = (uri: string) => <Artwork uri={uri} size={QUICK_HEIGHT} radius={0} />;

export function HomeQuick() {
  const { width } = useResponsive();
  const liked = useLikesStore((s) => s.songs);
  const playlists = useLibraryStore((s) => s.playlists);
  const recents = usePlayerStore((s) => s.recentlyPlayed);

  const columns = width >= 1000 ? 4 : width >= 660 ? 3 : 2;
  const quick: Quick[] = [
    {
      id: 'liked',
      title: 'Liked songs',
      art: (
        <View style={{ width: QUICK_HEIGHT, height: QUICK_HEIGHT, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.canvasDeep }}>
          <Heart size={22} color={colors.onDark} fill={colors.onDark} />
        </View>
      ),
      songs: () => liked,
      onOpen: () => router.navigate('/liked'),
    },
    ...playlists
      .filter((list) => list.songs.length > 0)
      .slice(0, columns)
      .map((list) => ({
        id: `playlist:${list.id}`,
        title: list.name,
        art: art(list.cover ?? list.songs[0].thumbnail),
        songs: () => list.songs,
        onOpen: () => router.navigate({ pathname: '/playlist/[id]', params: { id: list.id } }),
      })),
    ...recents.map((song, i) => ({ id: `quick:${song.id}`, title: song.title, art: art(song.thumbnail), songs: () => recents.slice(i) })),
  ].slice(0, columns * 2);

  // Whole rows, so the last one never ends in a gap of a different width.
  const rows = Array.from({ length: Math.ceil(quick.length / columns) }, (_, i) => quick.slice(i * columns, (i + 1) * columns));

  return (
    <View style={{ gap: spacing.sm, paddingHorizontal: spacing.lg, marginBottom: spacing.xl }}>
      {rows.map((row) => (
        <View key={row[0].id} style={{ flexDirection: 'row', gap: spacing.sm }}>
          {row.map((item) => (
            <QuickTile key={item.id} {...item} />
          ))}
          {Array.from({ length: columns - row.length }, (_, i) => (
            <View key={i} style={{ flex: 1 }} />
          ))}
        </View>
      ))}
    </View>
  );
}
