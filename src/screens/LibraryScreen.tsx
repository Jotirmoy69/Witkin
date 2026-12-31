/**
 * LibraryScreen — Figma "Library". A title with a "+" to create a playlist, then
 * a two-column grid of vinyl cards (dark disk on a cream tile, name + a small
 * dark play button) for the user's playlists.

 */

import { router, type Href } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { ArrowDownCircle, Heart, Link, Pin, Play, Plus } from 'lucide-react-native';

import { Screen } from '@/components/layout/Screen';
import { AddSharedDialog } from '@/components/ui/AddSharedDialog';
import { Artwork, useShowsPoster } from '@/components/ui/Artwork';
import { IconButton } from '@/components/ui/Button';
import { CreatePlaylistDialog } from '@/components/ui/CreatePlaylistDialog';
import { OnPhoneRow } from '@/components/ui/OnPhoneRow';
import { PressableScale } from '@/components/ui/PressableScale';
import { Text } from '@/components/ui/Text';
import { colors, rounded, shadows, spacing } from '@/design/tokens';
import { useResponsive } from '@/hooks/useResponsive';
import { useSongActions } from '@/hooks/useSongActions';
import { haptics } from '@/lib/haptics';
import { downloadedCount, useDownloadStore } from '@/store/downloadStore';
import { DOWNLOADED_PLAYLIST_ID, useLibraryStore } from '@/store/libraryStore';
import { useLikesStore } from '@/store/likesStore';
import { usePlayerStore } from '@/store/playerStore';

interface CardModel {
  key: string;
  name: string;
  onOpen: () => void;
  onPlay: () => void;
  art?: React.ReactNode;
  cover?: string;
  downloaded?: boolean;
  pinned?: boolean;
  /** Long press. */
  onPin?: () => void;
}

export function LibraryScreen() {
  const [createOpen, setCreateOpen] = useState(false);
  const { width, isWide } = useResponsive();

  const playlists = useLibraryStore((s) => s.playlists);
  const playQueue = usePlayerStore((s) => s.playQueue);
  const likedSongs = useLikesStore((s) => s.songs);
  const { play } = useSongActions();
  const records = useDownloadStore((s) => s.records);
  const togglePinned = useLibraryStore((s) => s.togglePinned);
  const [linkOpen, setLinkOpen] = useState(false);
  const likedCover = likedSongs.find((s) => s.thumbnail)?.thumbnail;
  const likedShowsPoster = useShowsPoster(likedCover);

  const cols = isWide ? 3 : 2;
  const horizontalPad = spacing.base * 2;
  const gap = spacing.base;
  const contentWidth = Math.min(width, isWide ? 1100 : width) - horizontalPad;
  const cardWidth = (contentWidth - gap * (cols - 1)) / cols;
  const liked: CardModel = {
    key: 'liked',
    name: 'Liked',
    onOpen: () => router.navigate('/liked' as Href),
    onPlay: () => likedSongs.length > 0 && play(likedSongs[0], likedSongs),
    cover: likedCover,
    art: likedShowsPoster ? undefined : <Heart size={cardWidth * 0.36} color={colors.ink} fill={colors.ink} />,
  };
  const cards: CardModel[] = [
    liked,
    // Pinned ones first, otherwise in the order they were.
    ...[...playlists].sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned)).map((pl) => ({
      key: pl.id,
      name: pl.name,
      cover: pl.cover ?? pl.songs.find((s) => s.thumbnail)?.thumbnail,
      pinned: pl.pinned,
      onPin: () => {
        haptics.longPress();
        togglePinned(pl.id);
      },
      downloaded:
        pl.id !== DOWNLOADED_PLAYLIST_ID && pl.songs.length > 0 && downloadedCount(pl.songs, records) === pl.songs.length,
      onOpen: () => router.navigate({ pathname: '/playlist/[id]', params: { id: pl.id } }),
      onPlay: () => pl.songs.length > 0 && playQueue(pl.songs, 0),
    })),
  ];

  return (
    <Screen scroll={false} padded={false}>
      <View style={{ paddingHorizontal: spacing.base }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.lg }}>
          <Text variant="displayLg">Library</Text>
          <View style={{ flexDirection: 'row', gap: spacing.sm }}>
            <IconButton label="Add a shared playlist" onPress={() => setLinkOpen(true)}>
              <Link size={22} color={colors.ink} />
            </IconButton>
            <IconButton label="Create playlist" onPress={() => setCreateOpen(true)}>
              <Plus size={26} color={colors.ink} />
            </IconButton>
          </View>
        </View>
      </View>

      <ScrollView contentContainerStyle={{ paddingHorizontal: spacing.base, paddingBottom: 160 }}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap }}>
          {cards.map((c) => (
            <LibraryCard key={c.key} width={cardWidth} name={c.name} onOpen={c.onOpen} onPlay={c.onPlay} art={c.art} cover={c.cover} downloaded={c.downloaded} pinned={c.pinned} onPin={c.onPin} />
          ))}
        </View>
        <OnPhoneRow />
      </ScrollView>

      <CreatePlaylistDialog visible={createOpen} onClose={() => setCreateOpen(false)} />
      <AddSharedDialog visible={linkOpen} onClose={() => setLinkOpen(false)} />
    </Screen>
  );
}

function LibraryCard({ width, name, onOpen, onPlay, art, cover, downloaded, pinned, onPin }: Omit<CardModel, 'key'> & { width: number }) {
  const diskSize = width * 0.6;
  return (
    <View style={{ width }}>
      <View style={{ position: 'relative' }}>
        <PressableScale
          accessibilityRole="button"
          accessibilityLabel={[name, pinned && 'pinned', downloaded && 'downloaded'].filter(Boolean).join(', ')}
          onPress={onOpen}
          onLongPress={onPin}
          style={{
            borderRadius: rounded.xxl,
            backgroundColor: colors.surfaceCard,
            borderWidth: 0.5,
            borderColor: colors.hairlineStrong,
            padding: spacing.base,
            paddingBottom: spacing.lg,
            ...shadows.card,
          }}>
          <View style={{ alignItems: 'center', paddingVertical: spacing.xs }}>
            {art ? <View style={{ height: diskSize, justifyContent: 'center' }}>{art}</View> : <Artwork size={diskSize} uri={cover} />}
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingRight: 36, marginTop: spacing.sm }}>
            {pinned ? <Pin size={14} color={colors.accent} fill={colors.accent} /> : null}
            {downloaded ? <ArrowDownCircle size={14} color={colors.accent} /> : null}
            <Text variant="titleSm" color="ink" numberOfLines={1} style={{ flexShrink: 1 }}>
              {name}
            </Text>
          </View>
        </PressableScale>

        <PressableScale
          accessibilityRole="button"
          accessibilityLabel={`Play ${name}`}
          hitSlop={8}
          scale={0.85}
          onPress={onPlay}
          style={{
            position: 'absolute',
            right: 12,
            bottom: 12,
            width: 28,
            height: 28,
            borderRadius: rounded.full,
            backgroundColor: colors.accent,
            alignItems: 'center',
            justifyContent: 'center',
          }}>
          <Play size={14} color={colors.onPrimary} fill={colors.onPrimary} style={{ marginLeft: 1 }} />
        </PressableScale>
      </View>
    </View>
  );
}

export default LibraryScreen;
