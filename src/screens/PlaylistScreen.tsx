/**
 * PlaylistScreen — playlist detail: editable name + description, play / Smart
 * Shuffle, per-track remove, and delete. Reached from the library + nav rail.
 */

import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, TextInput, View } from 'react-native';
import { ChevronLeft, Play, Settings2, Sparkles, Trash2, X } from 'lucide-react-native';

import { Button, HeaderActionButton, IconButton } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import { EmptyState } from '@/components/ui/EmptyState';
import { SongRow } from '@/components/ui/SongRow';
import { Text } from '@/components/ui/Text';
import { colors, fonts, rounded, spacing } from '@/design/tokens';
import { interleaveSmartShuffle } from '@/lib/recommendations';
import { useLibraryStore } from '@/store/libraryStore';
import { usePlayerStore } from '@/store/playerStore';
import { useRecommendationStore } from '@/store/recommendationStore';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export function PlaylistScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const playlist = useLibraryStore((s) => s.playlists.find((p) => p.id === id));
  const renamePlaylist = useLibraryStore((s) => s.renamePlaylist);
  const updateDescription = useLibraryStore((s) => s.updatePlaylistDescription);
  const removeFromPlaylist = useLibraryStore((s) => s.removeFromPlaylist);
  const deletePlaylist = useLibraryStore((s) => s.deletePlaylist);
  const playQueue = usePlayerStore((s) => s.playQueue);
  const smartShuffle = usePlayerStore((s) => s.smartShuffle);
  const toggleSmartShuffle = usePlayerStore((s) => s.toggleSmartShuffle);
  const smartShuffleRecs = useRecommendationStore((s) => s.smartShuffleRecs);

  const [editing, setEditing] = useState(false);

  if (!playlist) {
    return <EmptyState title="Playlist not found" actionLabel="Go to Library" onAction={() => router.navigate('/library')} />;
  }

  const play = async () => {
    if (playlist.songs.length === 0) return;
    if (smartShuffle) {
      const recs = await smartShuffleRecs(playlist.songs);
      playQueue(interleaveSmartShuffle(playlist.songs, recs), 0);
    } else {
      playQueue(playlist.songs, 0);
    }
  };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.canvas }} contentContainerStyle={{ paddingTop: insets.top + spacing.sm, paddingBottom: 160 }}>
      <View style={{ paddingHorizontal: spacing.base }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <IconButton label="Back" onPress={() => router.back()} style={{ marginLeft: -8 }}>
            <ChevronLeft size={26} color={colors.ink} />
          </IconButton>

          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs }}>
            <HeaderActionButton
              label="Open settings"
              size={40}
              onPress={() => router.navigate('/studio')}
              style={{ backgroundColor: 'rgba(255,255,255,0.45)' }}>
              <Settings2 size={20} color={colors.body} />
            </HeaderActionButton>
            <HeaderActionButton
              label="Delete playlist"
              size={40}
              onPress={() => {
                deletePlaylist(playlist.id);
                router.navigate('/library');
              }}
              style={{ backgroundColor: 'rgba(255,255,255,0.45)' }}>
              <Trash2 size={18} color={colors.body} />
            </HeaderActionButton>
          </View>
        </View>

        {editing ? (
          <View style={{ gap: spacing.sm, marginVertical: spacing.base }}>
            <TextInput
              value={playlist.name}
              onChangeText={(t) => renamePlaylist(playlist.id, t)}
              placeholder="Playlist name"
              placeholderTextColor={colors.muted}
              style={inputStyle}
            />
            <TextInput
              value={playlist.description ?? ''}
              onChangeText={(t) => updateDescription(playlist.id, t)}
              placeholder="Add a description"
              placeholderTextColor={colors.muted}
              multiline
              style={[inputStyle, { minHeight: 64 }]}
            />
            <Button label="Done" variant="secondary" onPress={() => setEditing(false)} />
          </View>
        ) : (
          <Pressable accessibilityRole="button" accessibilityLabel="Edit playlist details" onPress={() => setEditing(true)} style={{ marginVertical: spacing.base, gap: 4 }}>
            <Text variant="displayMd">{playlist.name}</Text>
            <Text variant="bodySm" color="body">
              {playlist.description || 'Tap to add a description'}
            </Text>
            <Text variant="caption" color="muted">
              {playlist.songs.length} {playlist.songs.length === 1 ? 'song' : 'songs'}
            </Text>
          </Pressable>
        )}

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.base }}>
          <Button label="Play" icon={<Play size={16} color={colors.onPrimary} fill={colors.onPrimary} />} onPress={play} />
          <Chip
            label="Smart Shuffle"
            active={smartShuffle}
            icon={<Sparkles size={14} color={smartShuffle ? colors.onPrimary : colors.body} />}
            onPress={toggleSmartShuffle}
          />
        </View>
      </View>

      {playlist.songs.length === 0 ? (
        <EmptyState
          title="This playlist is empty"
          message="Add songs from search, your library, or any song's ⋮ menu."
          actionLabel="Find songs"
          onAction={() => router.navigate('/search')}
        />
      ) : (
        playlist.songs.map((song) => (
          <SongRow
            key={song.id}
            song={song}
            context={playlist.songs}
            trailing={
              <IconButton label="Remove from playlist" size={28} onPress={() => removeFromPlaylist(playlist.id, song.id)}>
                <X size={18} color={colors.muted} />
              </IconButton>
            }
          />
        ))
      )}
    </ScrollView>
  );
}

const inputStyle = {
  color: colors.ink,
  backgroundColor: colors.surfaceCard,
  borderRadius: rounded.md,
  borderWidth: 1,
  borderColor: colors.hairline,
  paddingHorizontal: spacing.sm,
  paddingVertical: spacing.sm,
  fontFamily: fonts.interRegular,
  fontSize: 15,
} as const;

export default PlaylistScreen;
