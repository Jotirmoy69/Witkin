/** LikedScreen — hearted songs (play or shuffle them) and hearted artists. */

import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { TopFade } from '@/components/ui/TopFade';
import { router } from 'expo-router';
import { useState } from 'react';
import { FlatList, View } from 'react-native';
import { ChevronLeft, Play, Shuffle } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Artwork } from '@/components/ui/Artwork';
import { Button, IconButton } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { HeartPop } from '@/components/ui/HeartPop';
import { LikeButton } from '@/components/ui/LikeButton';
import { PressableScale } from '@/components/ui/PressableScale';
import { SongRow } from '@/components/ui/SongRow';
import { SortableList } from '@/components/ui/SortableList';
import { Text } from '@/components/ui/Text';
import { colors, rounded, spacing } from '@/design/tokens';
import { useSongActions } from '@/hooks/useSongActions';
import { shuffled } from '@/lib/utils';
import { useLikesStore, type LikedArtist } from '@/store/likesStore';

export function LikedScreen() {
  const insets = useSafeAreaInsets();
  const songs = useLikesStore((s) => s.songs);
  const artists = useLikesStore((s) => s.artists);
  const moveSong = useLikesStore((s) => s.moveSong);
  const [tab, setTab] = useState<'songs' | 'artists'>('songs');
  const { play } = useSongActions();

  const playAll = (list = songs) => {
    if (list.length > 0) play(list[0], list);
  };

  const count = tab === 'songs' ? songs.length : artists.length;
  const noun = tab === 'songs' ? 'song' : 'artist';

  const header = (
    <View style={{ paddingHorizontal: spacing.base, marginBottom: spacing.base }}>
      <IconButton label="Back" onPress={() => router.back()} style={{ marginLeft: -8 }}>
        <ChevronLeft size={26} color={colors.ink} />
      </IconButton>
      <Text variant="displayMd" style={{ marginTop: spacing.base }}>
        Liked
      </Text>
      <Text variant="caption" color="muted">
        {count} {count === 1 ? noun : `${noun}s`}
      </Text>
      <View style={{ marginTop: spacing.base }}>
        <SegmentedControl
          options={[{ id: 'songs', label: 'Songs' }, { id: 'artists', label: 'Artists' }]}
          value={tab}
          onChange={setTab}
        />
      </View>
      {tab === 'songs' && songs.length > 0 ? (
        <View style={{ flexDirection: 'row', gap: spacing.sm, marginTop: spacing.base }}>
          <Button label="Play" icon={<Play size={16} color={colors.onPrimary} fill={colors.onPrimary} />} onPress={() => playAll()} />
          <Button label="Shuffle" variant="outline" icon={<Shuffle size={16} color={colors.ink} />} onPress={() => playAll(shuffled(songs))} />
        </View>
      ) : null}
    </View>
  );

  const listStyle = { flex: 1, backgroundColor: colors.canvas };
  const contentStyle = { paddingTop: insets.top + spacing.sm, paddingBottom: 160 };

  if (tab === 'artists') {
    return (
      <>
        <FlatList
          key="artists"
          style={listStyle}
          contentContainerStyle={contentStyle}
          data={artists}
          keyExtractor={(artist) => artist.id}
          ListHeaderComponent={header}
          ListEmptyComponent={<EmptyState title="No liked artists yet" message="Follow an artist from their page and they will show up here." />}
          renderItem={({ item }) => <ArtistRow artist={item} />}
        />
        <TopFade />
      </>
    );
  }

  return (
    <>
      <SortableList
        key="songs"
        style={{ backgroundColor: colors.canvas }}
        paddingTop={contentStyle.paddingTop}
        paddingBottom={contentStyle.paddingBottom}
        songs={songs}
        onMove={(song, to) => moveSong(song.id, to)}
        header={header}
        empty={
          <EmptyState
            title="No liked songs yet"
            message="Tap the heart on the player, or in any song's ⋮ menu."
            actionLabel="Find songs"
            onAction={() => router.navigate('/search')}
          />
        }
        renderSong={(song, index) => (
          <SongRow
            song={song}
            context={songs}
            onNudge={(by) => moveSong(song.id, index + by)}
            trailing={<LikeButton song={song} size={18} onDark />}
          />
        )}
      />
      <TopFade />
    </>
  );
}

function ArtistRow({ artist }: { artist: LikedArtist }) {
  const toggleArtist = useLikesStore((s) => s.toggleArtist);
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        marginHorizontal: spacing.base,
        marginBottom: spacing.xs,
        paddingRight: spacing.xs,
        borderRadius: rounded.card,
        backgroundColor: colors.surfaceCard,
      }}>
      <PressableScale
        accessibilityRole="button"
        accessibilityLabel={artist.name}
        onPress={() => router.navigate({ pathname: '/artist/[id]', params: { id: artist.id } })}
        style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.sm }}>
        <Artwork uri={artist.image} size={44} radius={22} />
        <Text variant="titleSm" color="ink" numberOfLines={1} style={{ flex: 1 }}>
          {artist.name}
        </Text>
      </PressableScale>
      <IconButton label={`Unfollow ${artist.name}`} onPress={() => toggleArtist(artist)}>
        <HeartPop liked size={20} color={colors.ink} />
      </IconButton>
    </View>
  );
}

export default LikedScreen;
