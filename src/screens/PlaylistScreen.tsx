/**
 * PlaylistScreen — playlist detail: editable name + description, play / Smart
 * Shuffle, per-track remove, and delete. Reached from the library + nav rail.
 */

import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { FlatList, Pressable, TextInput, View } from 'react-native';
import { ChevronLeft, Play, Settings2, Sparkles, Trash2, X } from 'lucide-react-native';

import { Button, HeaderActionButton, IconButton } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import { Dialog } from '@/components/ui/Dialog';
import { EmptyState } from '@/components/ui/EmptyState';
import { SongRow } from '@/components/ui/SongRow';
import { SortableHandle } from '@/components/ui/SortableHandle';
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
  const movePlaylistSong = useLibraryStore((s) => s.movePlaylistSong);
  const deletePlaylist = useLibraryStore((s) => s.deletePlaylist);
  const playQueue = usePlayerStore((s) => s.playQueue);
  const smartShuffle = usePlayerStore((s) => s.smartShuffle);
  const toggleSmartShuffle = usePlayerStore((s) => s.toggleSmartShuffle);
  const smartShuffleRecs = useRecommendationStore((s) => s.smartShuffleRecs);

  const [editing, setEditing] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [draggingIndex, setDraggingIndex] = useState<number | null>(null);
  const [dropIndex, setDropIndex] = useState<number | null>(null);
  const [dragTranslationY, setDragTranslationY] = useState(0);
  const rowStep = 76;

  const startDrag = useCallback((index: number) => {
    setDraggingIndex(index);
    setDropIndex(index);
    setDragTranslationY(0);
  }, []);

  const moveDrag = useCallback((index: number, translationY: number) => {
    const songCount = playlist?.songs.length ?? 0;
    const nextIndex = Math.max(0, Math.min(songCount - 1, index + Math.round(translationY / rowStep)));
    setDropIndex(nextIndex);
    setDragTranslationY(translationY);
  }, [playlist?.songs.length]);

  const endDrag = useCallback(() => {
    if (draggingIndex !== null && dropIndex !== null && draggingIndex !== dropIndex && playlist) {
      movePlaylistSong(playlist.id, draggingIndex, dropIndex);
    }
    setDraggingIndex(null);
    setDropIndex(null);
    setDragTranslationY(0);
  }, [draggingIndex, dropIndex, movePlaylistSong, playlist]);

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

  const insertionLineIndex = dropIndex === null || draggingIndex === null || dropIndex === draggingIndex
    ? -1
    : dropIndex > draggingIndex
      ? dropIndex + 1
      : dropIndex;

  const header = (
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
              onPress={() => setConfirmingDelete(true)}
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
  );

  // Only the rows on screen are drawn, so long imported playlists open quickly.
  return (
    <>
    <FlatList
      style={{ flex: 1, backgroundColor: colors.canvas }}
      contentContainerStyle={{ paddingTop: insets.top + spacing.sm, paddingBottom: 160 }}
      data={playlist.songs}
      extraData={[draggingIndex, dropIndex, dragTranslationY]}
      keyExtractor={(song) => song.id}
      keyboardShouldPersistTaps="handled"
      removeClippedSubviews={false}
      ListHeaderComponent={header}
      ListEmptyComponent={
        <EmptyState
          title="This playlist is empty"
          message="Add songs from search, your library, or any song's ⋮ menu."
          actionLabel="Find songs"
          onAction={() => router.navigate('/search')}
        />
      }
      renderItem={({ item: song, index }) => {
        const isDragging = draggingIndex === index;
        return (
          <View style={{ zIndex: isDragging ? 2 : 0 }}>
            {insertionLineIndex === index ? <View style={styles.insertionLine} /> : null}
            <View
              style={{
                opacity: isDragging ? 0.72 : 1,
                transform: [{ translateY: isDragging ? Math.max(-24, Math.min(24, dragTranslationY)) : 0 }],
              }}>
              <SongRow
                song={song}
                context={playlist.songs}
                trailing={
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs }}>
                    <SortableHandle
                      label={`Reorder ${song.title}`}
                      onDragStart={() => startDrag(index)}
                      onDragMove={(translationY) => moveDrag(index, translationY)}
                      onDragEnd={endDrag}
                    />
                    <IconButton label="Remove from playlist" size={28} onPress={() => removeFromPlaylist(playlist.id, song.id)}>
                      <X size={18} color={colors.muted} />
                    </IconButton>
                  </View>
                }
              />
            </View>
          </View>
        );
      }}
      ListFooterComponent={
        dropIndex !== null && draggingIndex !== null && dropIndex !== draggingIndex && dropIndex >= playlist.songs.length - 1 ? (
          <View style={styles.insertionLine} />
        ) : null
      }
    />
    <Dialog visible={confirmingDelete} onClose={() => setConfirmingDelete(false)} title="Delete playlist?">
      <Text variant="bodySm" color="body">
        "{playlist.name}" will be removed from your library. This cannot be undone.
      </Text>
      <Button
        fullWidth
        label="Delete"
        onPress={() => {
          setConfirmingDelete(false);
          deletePlaylist(playlist.id);
          router.navigate('/library');
        }}
      />
      <Button fullWidth label="Cancel" variant="secondary" onPress={() => setConfirmingDelete(false)} />
    </Dialog>
    </>
  );
}

const styles = {
  insertionLine: {
    height: 3,
    marginHorizontal: spacing.base,
    marginVertical: spacing.xs,
    borderRadius: rounded.pill,
    backgroundColor: colors.accent,
  },
};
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
