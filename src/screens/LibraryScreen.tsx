/**
 * LibraryScreen — the user's collection: a segmented view of Playlists and
 * Liked Songs. Liked Songs supports Smart Shuffle (recommendations interleaved
 * into playback, Spotify-style).
 */

import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { Heart, ListMusic, Play, Plus, Shuffle, Sparkles } from 'lucide-react-native';

import { Screen } from '@/components/layout/Screen';
import { Artwork } from '@/components/ui/Artwork';
import { Button, IconButton } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import { CreatePlaylistDialog } from '@/components/ui/CreatePlaylistDialog';
import { EmptyState } from '@/components/ui/EmptyState';
import { SongRow } from '@/components/ui/SongRow';
import { Text } from '@/components/ui/Text';
import { colors, rounded, sizes, spacing } from '@/design/tokens';
import { interleaveSmartShuffle } from '@/lib/recommendations';
import { useLibraryStore } from '@/store/libraryStore';
import { usePlayerStore } from '@/store/playerStore';
import { useRecommendationStore } from '@/store/recommendationStore';

type Tab = 'playlists' | 'liked';

export function LibraryScreen() {
  const [tab, setTab] = useState<Tab>('playlists');
  const [createOpen, setCreateOpen] = useState(false);

  const likedSongs = useLibraryStore((s) => s.likedSongs);
  const playlists = useLibraryStore((s) => s.playlists);
  const playQueue = usePlayerStore((s) => s.playQueue);
  const smartShuffle = usePlayerStore((s) => s.smartShuffle);
  const toggleSmartShuffle = usePlayerStore((s) => s.toggleSmartShuffle);
  const smartShuffleRecs = useRecommendationStore((s) => s.smartShuffleRecs);

  const playLiked = async () => {
    if (likedSongs.length === 0) return;
    if (smartShuffle) {
      const recs = await smartShuffleRecs(likedSongs);
      playQueue(interleaveSmartShuffle(likedSongs, recs), 0);
    } else {
      playQueue(likedSongs, 0);
    }
  };

  return (
    <Screen scroll={false} padded={false}>
      <View style={{ paddingHorizontal: spacing.base, gap: spacing.base }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Text variant="displayLg">Your Library</Text>
          <IconButton label="Create playlist" onPress={() => setCreateOpen(true)}>
            <Plus size={22} color={colors.ink} />
          </IconButton>
        </View>

        <View style={{ flexDirection: 'row', gap: spacing.xs }}>
          <Chip label="Playlists" active={tab === 'playlists'} onPress={() => setTab('playlists')} />
          <Chip label="Liked Songs" active={tab === 'liked'} onPress={() => setTab('liked')} />
        </View>
      </View>

      {tab === 'playlists' ? (
        <ScrollView contentContainerStyle={{ padding: spacing.base, paddingBottom: 160 }}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.base }}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Create playlist"
              onPress={() => setCreateOpen(true)}
              style={{ width: sizes.shelfCard }}>
              <View
                style={{
                  width: sizes.shelfCard,
                  height: sizes.shelfCard,
                  borderRadius: rounded.md,
                  borderWidth: 1,
                  borderColor: colors.hairlineStrong,
                  borderStyle: 'dashed',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: spacing.xs,
                }}>
                <Plus size={28} color={colors.body} />
                <Text variant="bodySm" color="body">
                  New playlist
                </Text>
              </View>
            </Pressable>

            {playlists.map((pl) => (
              <Pressable
                key={pl.id}
                accessibilityRole="button"
                accessibilityLabel={pl.name}
                onPress={() => router.navigate({ pathname: '/playlist/[id]', params: { id: pl.id } })}
                style={{ width: sizes.shelfCard }}>
                <PlaylistCover songs={pl.songs} size={sizes.shelfCard} />
                <Text variant="titleSm" numberOfLines={1} style={{ marginTop: 8 }}>
                  {pl.name}
                </Text>
                <Text variant="bodySm" color="body">
                  {pl.songs.length} {pl.songs.length === 1 ? 'song' : 'songs'}
                </Text>
              </Pressable>
            ))}
          </View>
        </ScrollView>
      ) : (
        <ScrollView contentContainerStyle={{ paddingBottom: 160 }}>
          {likedSongs.length === 0 ? (
            <EmptyState
              icon={<Heart size={40} color={colors.muted} />}
              title="Songs you like will appear here"
              message="Tap the heart on any track to save it to Liked Songs."
              actionLabel="Find something to play"
              onAction={() => router.navigate('/search')}
            />
          ) : (
            <>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.base, paddingVertical: spacing.sm }}>
                <Button label="Play" icon={<Play size={16} color={colors.onPrimary} fill={colors.onPrimary} />} onPress={playLiked} />
                <Chip
                  label="Smart Shuffle"
                  active={smartShuffle}
                  icon={<Sparkles size={14} color={smartShuffle ? colors.onPrimary : colors.body} />}
                  onPress={toggleSmartShuffle}
                />
                <IconButton label="Shuffle play" onPress={playLiked}>
                  <Shuffle size={20} color={colors.body} />
                </IconButton>
              </View>
              {likedSongs.map((s) => (
                <SongRow key={s.id} song={s} context={likedSongs} />
              ))}
            </>
          )}
        </ScrollView>
      )}

      <CreatePlaylistDialog visible={createOpen} onClose={() => setCreateOpen(false)} />
    </Screen>
  );
}

/** A 1- or 4-up playlist cover built from its first tracks' artwork. */
function PlaylistCover({ songs, size }: { songs: { thumbnail: string }[]; size: number }) {
  if (songs.length === 0) {
    return (
      <View style={{ width: size, height: size, borderRadius: rounded.md, backgroundColor: colors.surfaceStrong, alignItems: 'center', justifyContent: 'center' }}>
        <ListMusic size={size * 0.3} color={colors.mutedSoft} />
      </View>
    );
  }
  if (songs.length < 4) {
    return <Artwork uri={songs[0].thumbnail} size={size} radius={rounded.md} />;
  }
  return (
    <View style={{ width: size, height: size, borderRadius: rounded.md, overflow: 'hidden', flexDirection: 'row', flexWrap: 'wrap' }}>
      {songs.slice(0, 4).map((s, i) => (
        <Artwork key={i} uri={s.thumbnail} size={size / 2} radius={0} />
      ))}
    </View>
  );
}

export default LibraryScreen;
