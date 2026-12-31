/**
 * PlaylistScreen — playlist detail: editable name + description, play / Smart
 * Shuffle, per-track remove, and delete. Reached from the library + nav rail.
 */

import SvgGear from '@/assets/gear.svg';
import { TopFade } from '@/components/ui/TopFade';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { FlatList, Pressable, View } from 'react-native';
import { Camera, Check, ChevronLeft, Download, Pin, Play, Share2, Sparkles, Trash2, X } from 'lucide-react-native';

import { Artwork } from '@/components/ui/Artwork';
import { PressableScale } from '@/components/ui/PressableScale';
import { SquircleInput } from '@/components/ui/Squircle';
import { Button, HeaderActionButton, IconButton } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import { Dialog } from '@/components/ui/Dialog';
import { EmptyState } from '@/components/ui/EmptyState';
import { SongRow } from '@/components/ui/SongRow';
import { SortableHandle } from '@/components/ui/SortableHandle';
import { Text } from '@/components/ui/Text';
import { colors, fonts, rounded, spacing } from '@/design/tokens';
import { useSmartShuffle } from '@/hooks/useSmartShuffle';
import { haptics } from '@/lib/haptics';
import { pickPlaylistCover } from '@/lib/playlistCover';
import { sharePlaylist } from '@/lib/sharePlaylist';
import { accountsAvailable } from '@/lib/supabase';
import { downloadedCount, useDownloadStore } from '@/store/downloadStore';
import { DOWNLOADED_PLAYLIST_ID, useLibraryStore } from '@/store/libraryStore';
import { useStudioStore } from '@/store/studioStore';
import { toast } from '@/store/toastStore';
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
  const smartShuffle = useSmartShuffle(playlist?.songs ?? []);
  const setPlaylistCover = useLibraryStore((s) => s.setPlaylistCover);
  const showPoster = useStudioStore((s) => s.settings.showPoster);
  const records = useDownloadStore((s) => s.records);
  const downloading = useDownloadStore((s) => !!s.batches[id]);
  const downloadPlaylist = useDownloadStore((s) => s.downloadPlaylist);

  const togglePinned = useLibraryStore((s) => s.togglePinned);

  const [editing, setEditing] = useState(false);
  const [sharing, setSharing] = useState(false);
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

  const saved = downloadedCount(playlist.songs, records);
  const allSaved = playlist.songs.length > 0 && saved === playlist.songs.length;

  const changeCover = async () => {
    try {
      const cover = await pickPlaylistCover();
      if (cover) setPlaylistCover(playlist.id, cover);
    } catch {
      toast.error('Could not use that picture. Try another one.');
    }
  };

  const share = async () => {
    if (sharing) return;
    setSharing(true);
    try {
      await sharePlaylist(playlist);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not share this playlist.');
    } finally {
      setSharing(false);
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
            {playlist.id !== DOWNLOADED_PLAYLIST_ID ? (
              <>
                <HeaderActionButton
                  label={playlist.pinned ? 'Unpin playlist' : 'Pin playlist'}
                  size={40}
                  onPress={() => {
                    haptics.toggle(!playlist.pinned);
                    togglePinned(playlist.id);
                  }}
                  style={{ backgroundColor: playlist.pinned ? colors.accent : 'rgba(255,255,255,0.45)' }}>
                  <Pin size={18} color={playlist.pinned ? colors.onPrimary : colors.body} />
                </HeaderActionButton>
                {accountsAvailable ? (
                  <HeaderActionButton
                    label="Share playlist"
                    size={40}
                    onPress={() => void share()}
                    style={{ backgroundColor: 'rgba(255,255,255,0.45)', opacity: sharing ? 0.4 : 1 }}>
                    <Share2 size={18} color={colors.body} />
                  </HeaderActionButton>
                ) : null}
              </>
            ) : null}
            <HeaderActionButton
              label="Open settings"
              size={40}
              onPress={() => router.navigate('/studio')}
              style={{ backgroundColor: 'rgba(255,255,255,0.45)' }}>
              <SvgGear color={colors.body} width={22} height={22} />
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

        {showPoster ? (
          <View style={{ alignSelf: 'center', marginTop: spacing.sm }}>
            <PressableScale accessibilityRole="button" accessibilityLabel="Change playlist picture" scale={0.97} onPress={() => void changeCover()}>
              <Artwork size={180} uri={playlist.cover ?? playlist.songs[0]?.thumbnail} />
              <View style={styles.coverBadge}>
                <Camera size={16} color={colors.onPrimary} />
              </View>
            </PressableScale>
          </View>
        ) : null}

{editing ? (
          <View style={{ gap: spacing.sm, marginVertical: spacing.base }}>
            <SquircleInput
              value={playlist.name}
              onChangeText={(t) => renamePlaylist(playlist.id, t)}
              placeholder="Playlist name"
              placeholderTextColor={colors.muted}
              style={inputStyle}
            />
            <SquircleInput
              value={playlist.description ?? ''}
              onChangeText={(t) => updateDescription(playlist.id, t)}
              placeholder="Add a description"
              placeholderTextColor={colors.muted}
              multiline
              style={[inputStyle, { minHeight: 64 }]}
            />
            {showPoster && playlist.cover ? (
              <Button label="Remove my picture" variant="ghost" onPress={() => setPlaylistCover(playlist.id, undefined)} />
            ) : null}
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
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.base }}>
          <Button label="Play" icon={<Play size={16} color={colors.onPrimary} fill={colors.onPrimary} />} onPress={() => smartShuffle.start()} />
          <Chip
            label="Smart Shuffle"
            active={smartShuffle.on}
            icon={<Sparkles size={14} color={smartShuffle.on ? colors.onPrimary : colors.body} />}
            onPress={smartShuffle.toggle}
          />
          {playlist.id !== DOWNLOADED_PLAYLIST_ID && playlist.songs.length > 0 ? (
            <PressableScale
              accessibilityRole="button"
              accessibilityLabel={downloading ? `Downloading, ${saved} of ${playlist.songs.length}` : allSaved ? 'Playlist downloaded' : 'Download playlist'}
              hitSlop={6}
              scale={0.9}
              onPress={() => void downloadPlaylist(playlist.id, playlist.songs)}
              style={[styles.download, allSaved && { backgroundColor: colors.accent }]}>
              {downloading ? (
                <Text variant="caption" color="body">{`${saved}/${playlist.songs.length}`}</Text>
              ) : allSaved ? (
                <Check size={20} color={colors.onPrimary} />
              ) : (
                <Download size={20} color={colors.body} />
              )}
            </PressableScale>
          ) : null}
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
                onPress={smartShuffle.on ? () => smartShuffle.start(song) : undefined}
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
    <TopFade />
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
  download: {
    minWidth: 44,
    height: 44,
    paddingHorizontal: 6,
    borderRadius: rounded.full,
    backgroundColor: colors.surfaceCard,
    borderWidth: 1,
    borderColor: colors.hairline,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  coverBadge: {
    position: 'absolute' as const,
    right: 8,
    bottom: 8,
    width: 32,
    height: 32,
    borderRadius: rounded.full,
    backgroundColor: colors.accent,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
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
  fontSize: 15, letterSpacing: -0.23,
} as const;

export default PlaylistScreen;
