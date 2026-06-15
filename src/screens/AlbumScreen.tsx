/**
 * AlbumScreen — album detail: artwork header, play/shuffle, like, and the
 * numbered track listing. Reached from "Go to album" and Home album cards.
 */

import { router, useLocalSearchParams } from 'expo-router';
import { ScrollView, View } from 'react-native';
import { ChevronLeft, Heart, Play, Radio } from 'lucide-react-native';

import { Artwork } from '@/components/ui/Artwork';
import { BadgePill } from '@/components/ui/BadgePill';
import { Button, IconButton } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { SongRow } from '@/components/ui/SongRow';
import { Text } from '@/components/ui/Text';
import { colors, spacing } from '@/design/tokens';
import { useSongActions } from '@/hooks/useSongActions';
import { usePlayerStore } from '@/store/playerStore';
import { useStudioStore } from '@/store/studioStore';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export function AlbumScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const album = useStudioStore((s) => s.albums.find((a) => a.id === id));
  const likedAlbums = useStudioStore((s) => s.likedAlbums);
  const toggleAlbumLike = useStudioStore((s) => s.toggleAlbumLike);
  const playQueue = usePlayerStore((s) => s.playQueue);
  const { startRadio } = useSongActions();

  if (!album) {
    return <EmptyState title="Album not found" actionLabel="Go back" onAction={() => router.back()} />;
  }

  const liked = likedAlbums.includes(album.id);

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.canvas }} contentContainerStyle={{ paddingTop: insets.top + spacing.sm, paddingBottom: 160 }}>
      <View style={{ paddingHorizontal: spacing.base }}>
        <IconButton label="Back" onPress={() => router.back()} style={{ marginLeft: -8 }}>
          <ChevronLeft size={26} color={colors.ink} />
        </IconButton>

        <View style={{ alignItems: 'center', gap: spacing.sm, marginVertical: spacing.base }}>
          <Artwork uri={album.artwork} size={200} radius={16} />
          <Text variant="displayMd" style={{ textAlign: 'center', marginTop: spacing.sm }}>
            {album.title}
          </Text>
          <Text variant="titleSm" color="body">
            {album.artist}
          </Text>
          <View style={{ flexDirection: 'row', gap: spacing.xs }}>
            <BadgePill label={album.genre} />
            <BadgePill label={album.year} />
          </View>
          <Text variant="bodySm" color="body" style={{ textAlign: 'center', maxWidth: 420 }}>
            {album.description}
          </Text>
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.base }}>
          <Button label="Play" icon={<Play size={16} color={colors.onPrimary} fill={colors.onPrimary} />} onPress={() => playQueue(album.tracks, 0)} />
          <IconButton label="Album radio" onPress={() => startRadio(album.tracks[0])}>
            <Radio size={22} color={colors.body} />
          </IconButton>
          <IconButton label={liked ? 'Unlike album' : 'Like album'} onPress={() => toggleAlbumLike(album.id)}>
            <Heart size={22} color={liked ? colors.accent : colors.body} fill={liked ? colors.accent : 'transparent'} />
          </IconButton>
        </View>
      </View>

      {album.tracks.map((track, i) => (
        <SongRow key={track.id} song={track} context={album.tracks} index={i + 1} />
      ))}
    </ScrollView>
  );
}

export default AlbumScreen;
