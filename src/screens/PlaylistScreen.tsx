/**
 * PlaylistScreen — playlist detail: editable name + description, play / Smart
 * Shuffle, per-track remove, and delete. Reached from the library + nav rail.
 */

import SvgGear from '@/assets/gear.svg';
import { TopFade } from '@/components/ui/TopFade';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { FlatList, Pressable, useWindowDimensions, View } from 'react-native';
import { Check, ChevronLeft, Download, Pencil, Pin, Play, Share2, Sparkles, Trash2, X } from 'lucide-react-native';

import { Artwork } from '@/components/ui/Artwork';
import { PressableScale } from '@/components/ui/PressableScale';
import { SquircleInput } from '@/components/ui/Squircle';
import { Button, HeaderActionButton, IconButton } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { EmptyState } from '@/components/ui/EmptyState';
import { MissingSongs } from '@/components/ui/MissingSongs';
import { SongRow } from '@/components/ui/SongRow';
import { SortableHandle } from '@/components/ui/SortableHandle';
import { Text } from '@/components/ui/Text';
import { colors, fonts, rounded, shadows, spacing, themed } from '@/design/tokens';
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
  const { width } = useWindowDimensions();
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

  const coverSize = Math.round(Math.min(width * 0.68, 300));
  const minutes = Math.round(playlist.songs.reduce((sum, song) => sum + (song.durationSeconds ?? 0), 0) / 60);
  const own = playlist.id !== DOWNLOADED_PLAYLIST_ID;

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
        <HeaderActionButton label="Back" size={40} onPress={() => router.back()} style={styles.barButton}>
          <ChevronLeft size={22} color={colors.ink} />
        </HeaderActionButton>

        {/* The actions share one capsule, as iOS groups them. */}
        <View style={styles.capsule}>
          {own ? (
            <IconButton
              label={playlist.pinned ? 'Unpin playlist' : 'Pin playlist'}
              size={38}
              onPress={() => {
                haptics.toggle(!playlist.pinned);
                togglePinned(playlist.id);
              }}>
              <Pin size={19} color={colors.ink} fill={playlist.pinned ? colors.ink : 'none'} />
            </IconButton>
          ) : null}
          {own && accountsAvailable ? (
            <IconButton label="Share playlist" size={38} disabled={sharing} onPress={() => void share()} style={{ opacity: sharing ? 0.35 : 1 }}>
              <Share2 size={19} color={colors.ink} />
            </IconButton>
          ) : null}
          <IconButton label="Open settings" size={38} onPress={() => router.navigate('/studio')}>
            <SvgGear color={colors.ink} width={20} height={20} />
          </IconButton>
          {own ? (
            <IconButton label="Delete playlist" size={38} onPress={() => setConfirmingDelete(true)}>
              <Trash2 size={19} color={colors.ink} />
            </IconButton>
          ) : null}
        </View>
      </View>

      <View style={{ alignSelf: 'center', marginTop: spacing.lg }}>
        {showPoster ? (
          <PressableScale accessibilityRole="button" accessibilityLabel="Change playlist picture" scale={0.98} onPress={() => void changeCover()}>
            <Artwork size={coverSize} radius={Math.round(coverSize * 0.12)} uri={playlist.cover ?? playlist.songs[0]?.thumbnail} />
            {/* White with a dark pencil, so it reads on any picture. */}
            <View style={styles.coverBadge}>
              <Pencil size={19} color={colors.ink} />
            </View>
          </PressableScale>
        ) : (
          <Artwork size={coverSize} />
        )}
      </View>

      {editing ? (
        <View style={{ gap: spacing.sm, marginVertical: spacing.lg }}>
          <SquircleInput
            value={playlist.name}
            onChangeText={(t) => renamePlaylist(playlist.id, t)}
            placeholder="Playlist name"
            placeholderTextColor={colors.muted}
            style={inputStyles.input}
          />
          <SquircleInput
            value={playlist.description ?? ''}
            onChangeText={(t) => updateDescription(playlist.id, t)}
            placeholder="Add a description"
            placeholderTextColor={colors.muted}
            multiline
            style={[inputStyles.input, { minHeight: 64 }]}
          />
          {showPoster && playlist.cover ? (
            <Button label="Remove my picture" variant="ghost" onPress={() => setPlaylistCover(playlist.id, undefined)} />
          ) : null}
          <Button label="Done" variant="secondary" fullWidth onPress={() => setEditing(false)} />
        </View>
      ) : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Edit playlist details"
          onPress={() => setEditing(true)}
          style={{ marginVertical: spacing.lg, alignItems: 'center', gap: 4 }}>
          <Text variant="displayMd" style={{ textAlign: 'center' }} numberOfLines={2}>
            {playlist.name}
          </Text>
          <Text variant="bodySm" color="body" style={{ textAlign: 'center' }} numberOfLines={3}>
            {playlist.description || 'Tap to add a description'}
          </Text>
          <Text variant="bodySm" color="muted">
            {playlist.songs.length} {playlist.songs.length === 1 ? 'song' : 'songs'}
            {minutes > 0 ? ` · ${minutes} min` : ''}
          </Text>
        </Pressable>
      )}

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: spacing.base }}>
        <PressableScale
          accessibilityRole="button"
          accessibilityLabel="Play"
          onPress={() => smartShuffle.start()}
          style={[styles.action, { backgroundColor: colors.accent }]}>
          <Play size={17} color={colors.onPrimary} fill={colors.onPrimary} />
          <Text variant="titleSm" color="onPrimary">
            Play
          </Text>
        </PressableScale>
        <PressableScale
          accessibilityRole="button"
          accessibilityLabel="Smart Shuffle"
          accessibilityState={{ selected: smartShuffle.on }}
          onPress={smartShuffle.toggle}
          style={[styles.action, { backgroundColor: smartShuffle.on ? colors.accent : colors.surfaceCard }]}>
          <Sparkles size={16} color={smartShuffle.on ? colors.onPrimary : colors.ink} />
          <Text variant="titleSm" color={smartShuffle.on ? 'onPrimary' : 'ink'} numberOfLines={1}>
            Smart Shuffle
          </Text>
        </PressableScale>
        {own && playlist.songs.length > 0 ? (
          <PressableScale
            accessibilityRole="button"
            accessibilityLabel={downloading ? `Downloading, ${saved} of ${playlist.songs.length}` : allSaved ? 'Playlist downloaded' : 'Download playlist'}
            scale={0.9}
            onPress={() => void downloadPlaylist(playlist.id, playlist.songs)}
            style={[styles.download, allSaved && { backgroundColor: colors.accent }]}>
            {downloading ? (
              <Text variant="caption" color="body">{`${saved}/${playlist.songs.length}`}</Text>
            ) : allSaved ? (
              <Check size={21} color={colors.onPrimary} />
            ) : (
              <Download size={21} color={colors.ink} />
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
        <>
          {dropIndex !== null && draggingIndex !== null && dropIndex !== draggingIndex && dropIndex >= playlist.songs.length - 1 ? (
            <View style={styles.insertionLine} />
          ) : null}
          {playlist.missing?.length ? (
            <MissingSongs playlistId={playlist.id} songs={playlist.missing} />
          ) : null}
        </>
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

const styles = themed(() => ({
  barButton: { backgroundColor: colors.surfaceCard },
  capsule: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 4,
    paddingHorizontal: 6,
    height: 44,
    borderRadius: rounded.full,
    backgroundColor: colors.surfaceCard,
    ...shadows.card,
  },
  action: {
    flex: 1,
    height: 50,
    borderRadius: 16,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    gap: 7,
  },
  download: {
    width: 50,
    height: 50,
    borderRadius: 16,
    backgroundColor: colors.surfaceCard,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  coverBadge: {
    position: 'absolute' as const,
    right: 10,
    bottom: 10,
    width: 44,
    height: 44,
    borderRadius: rounded.full,
    backgroundColor: colors.bubble,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    ...shadows.card,
  },
  insertionLine: {
    height: 3,
    marginHorizontal: spacing.base,
    marginVertical: spacing.xs,
    borderRadius: rounded.pill,
    backgroundColor: colors.accent,
  },
}));
const inputStyles = themed(() => ({
  input: {
    color: colors.ink,
    backgroundColor: colors.surfaceCard,
    borderRadius: rounded.md,
    borderWidth: 1,
    borderColor: colors.hairline,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.sm,
    fontFamily: fonts.interRegular,
    fontSize: 15, letterSpacing: -0.23,
  } as const,
}));

export default PlaylistScreen;
