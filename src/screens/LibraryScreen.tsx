/**
 * LibraryScreen — Figma "Library". A title with a "+" to create a playlist, then
 * a two-column grid of vinyl cards (dark disk on a cream tile, name + a small
 * dark play button). Liked Songs is surfaced as the first card so it stays
 * reachable; the rest are the user's playlists.
 */

import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { Play, Plus } from 'lucide-react-native';

import { Screen } from '@/components/layout/Screen';
import { Artwork } from '@/components/ui/Artwork';
import { IconButton } from '@/components/ui/Button';
import { CreatePlaylistDialog } from '@/components/ui/CreatePlaylistDialog';
import { Text } from '@/components/ui/Text';
import { colors, rounded, shadows, spacing } from '@/design/tokens';
import { useResponsive } from '@/hooks/useResponsive';
import { useLibraryStore } from '@/store/libraryStore';
import { usePlayerStore } from '@/store/playerStore';

interface CardModel {
  key: string;
  name: string;
  onOpen: () => void;
  onPlay: () => void;
}

export function LibraryScreen() {
  const [createOpen, setCreateOpen] = useState(false);
  const { width, isWide } = useResponsive();

  const likedSongs = useLibraryStore((s) => s.likedSongs);
  const playlists = useLibraryStore((s) => s.playlists);
  const playQueue = usePlayerStore((s) => s.playQueue);

  const cols = isWide ? 3 : 2;
  const horizontalPad = spacing.base * 2;
  const gap = spacing.base;
  const contentWidth = Math.min(width, isWide ? 1100 : width) - horizontalPad;
  const cardWidth = (contentWidth - gap * (cols - 1)) / cols;

  const cards: CardModel[] = [
    {
      key: 'liked',
      name: 'Liked Songs',
      onOpen: () => likedSongs.length > 0 && playQueue(likedSongs, 0),
      onPlay: () => likedSongs.length > 0 && playQueue(likedSongs, 0),
    },
    ...playlists.map((pl) => ({
      key: pl.id,
      name: pl.name,
      onOpen: () => router.navigate({ pathname: '/playlist/[id]', params: { id: pl.id } }),
      onPlay: () => pl.songs.length > 0 && playQueue(pl.songs, 0),
    })),
  ];

  return (
    <Screen scroll={false} padded={false}>
      <View style={{ paddingHorizontal: spacing.base }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.lg }}>
          <Text variant="displayLg">Library</Text>
          <IconButton label="Create playlist" onPress={() => setCreateOpen(true)}>
            <Plus size={26} color={colors.ink} />
          </IconButton>
        </View>
      </View>

      <ScrollView contentContainerStyle={{ paddingHorizontal: spacing.base, paddingBottom: 160 }}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap }}>
          {cards.map((c) => (
            <LibraryCard key={c.key} width={cardWidth} name={c.name} onOpen={c.onOpen} onPlay={c.onPlay} />
          ))}
        </View>
      </ScrollView>

      <CreatePlaylistDialog visible={createOpen} onClose={() => setCreateOpen(false)} />
    </Screen>
  );
}

function LibraryCard({ width, name, onOpen, onPlay }: { width: number; name: string; onOpen: () => void; onPlay: () => void }) {
  const diskSize = width * 0.6;
  return (
    <View style={{ width }}>
      <View style={{ position: 'relative' }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={name}
          onPress={onOpen}
          style={(s) => ({
            borderRadius: rounded.xxl,
            backgroundColor: colors.surfaceCard,
            borderWidth: 0.5,
            borderColor: colors.hairlineStrong,
            padding: spacing.base,
            paddingBottom: spacing.lg,
            opacity: s.pressed ? 0.92 : 1,
            ...shadows.card,
          })}>
          <View style={{ alignItems: 'center', paddingVertical: spacing.xs }}>
            <Artwork size={diskSize} />
          </View>
          <View style={{ paddingRight: 36, marginTop: spacing.sm }}>
            <Text variant="titleSm" color="ink" numberOfLines={1}>
              {name}
            </Text>
          </View>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Play ${name}`}
          hitSlop={8}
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
        </Pressable>
      </View>
    </View>
  );
}

export default LibraryScreen;
