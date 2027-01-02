/**
 * LibraryScreen — a title with a "+" to create a playlist, then a two-column
 * grid of the listener's playlists: a large cover (or the vinyl on a cream tile)
 * with a play button on it, and the name underneath.

 */

import { router, type Href } from 'expo-router';
import { useState } from 'react';
import { Platform, ScrollView, View } from 'react-native';
import { ArrowDownCircle, Heart, Link, Pin, Play, Plus } from 'lucide-react-native';

import { AppendToJamButton } from '@/components/jam/AppendToJam';
import { Screen } from '@/components/layout/Screen';
import { AddSharedDialog } from '@/components/ui/AddSharedDialog';
import { Artwork, useShowsPoster } from '@/components/ui/Artwork';
import { IconButton } from '@/components/ui/Button';
import { CreatePlaylistDialog } from '@/components/ui/CreatePlaylistDialog';
import { OnPhoneRow } from '@/components/ui/OnPhoneRow';
import { PressableScale } from '@/components/ui/PressableScale';
import { ScrollFade } from '@/components/ui/ScrollFade';
import { Squircle } from '@/components/ui/Squircle';
import { Text } from '@/components/ui/Text';
import { colors, rounded, shadows, spacing } from '@/design/tokens';
import { useDesktopLayout, useResponsive } from '@/hooks/useResponsive';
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
  count: number;
  downloaded?: boolean;
  pinned?: boolean;
  /** Long press. */
  onPin?: () => void;
}

export function LibraryScreen() {
  const [createOpen, setCreateOpen] = useState(false);
  const { width, isWide } = useResponsive();
  // The tab bar of a phone floats over the bottom.
  const roomy = useDesktopLayout();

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
  // Rounded down, or a fraction of a pixel pushes the second card to a new row.
  const cardWidth = Math.floor((contentWidth - gap * (cols - 1)) / cols);
  const liked: CardModel = {
    key: 'liked',
    name: 'Liked',
    count: likedSongs.length,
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
      count: pl.songs.length,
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

      <ScrollFade color={colors.canvas} edges={roomy ? 'both' : 'top'}>
        {(fade) => (
          <ScrollView {...fade} contentContainerStyle={{ paddingHorizontal: spacing.base, paddingBottom: 160 }}>
            <AppendToJamButton style={{ marginBottom: spacing.base }} />
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap }}>
              {cards.map((c) => (
                <LibraryCard {...c} key={c.key} width={cardWidth} />
              ))}
            </View>
            {Platform.OS === 'web' ? null : <OnPhoneRow />}
          </ScrollView>
        )}
      </ScrollFade>

      <CreatePlaylistDialog visible={createOpen} onClose={() => setCreateOpen(false)} />
      <AddSharedDialog visible={linkOpen} onClose={() => setLinkOpen(false)} />
    </Screen>
  );
}

function LibraryCard({ width, name, count, onOpen, onPlay, art, cover, downloaded, pinned, onPin }: Omit<CardModel, 'key'> & { width: number }) {
  const poster = useShowsPoster(cover) && !art;
  const radius = Math.round(width * 0.14);
  return (
    <View style={{ width }}>
      <PressableScale
        accessibilityRole="button"
        accessibilityLabel={[name, pinned && 'pinned', downloaded && 'downloaded'].filter(Boolean).join(', ')}
        onPress={onOpen}
        onLongPress={onPin}>
        {poster ? (
          <Artwork size={width} radius={radius} uri={cover} />
        ) : (
          <Squircle
            style={{
              width,
              height: width,
              borderRadius: radius,
              backgroundColor: colors.surfaceCard,
              alignItems: 'center',
              justifyContent: 'center',
            }}>
            {art ?? <Artwork size={width * 0.74} uri={cover} />}
          </Squircle>
        )}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: spacing.sm }}>
          {pinned ? <Pin size={13} color={colors.accent} fill={colors.accent} /> : null}
          <Text variant="titleSm" color="ink" numberOfLines={1} style={{ flexShrink: 1 }}>
            {name}
          </Text>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          {downloaded ? <ArrowDownCircle size={13} color={colors.body} /> : null}
          <Text variant="bodySm" color="muted">
            {count} {count === 1 ? 'song' : 'songs'}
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
          right: 10,
          top: width - 46,
          width: 36,
          height: 36,
          borderRadius: rounded.full,
          backgroundColor: colors.bubble,
          alignItems: 'center',
          justifyContent: 'center',
          ...shadows.card,
        }}>
        <Play size={16} color={colors.ink} fill={colors.ink} style={{ marginLeft: 2 }} />
      </PressableScale>
    </View>
  );
}

export default LibraryScreen;
