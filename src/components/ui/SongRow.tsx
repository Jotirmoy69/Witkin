/**
 * SongRow — a track row for lists (search results, liked songs, queue, album).
 * Tapping plays it (within an optional context queue); the heart toggles like;
 * the ⋯ opens the full SongMenu. Self-contained so every list gets full actions.
 */

import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Ellipsis, Heart } from 'lucide-react-native';

import { Artwork } from '@/components/ui/Artwork';
import { SongMenu } from '@/components/ui/SongMenu';
import { Text } from '@/components/ui/Text';
import { colors, sizes, spacing } from '@/design/tokens';
import { useSongActions } from '@/hooks/useSongActions';
import { useLibraryStore } from '@/store/libraryStore';
import { usePlayerStore } from '@/store/playerStore';
import type { Song } from '@/types';

export interface SongRowProps {
  song: Song;
  /** queue context to start playback within (defaults to [song]). */
  context?: Song[];
  /** show a 1-based index instead of artwork (album track listing). */
  index?: number;
  onPress?: () => void;
  trailing?: React.ReactNode;
}

export function SongRow({ song, context, index, onPress, trailing }: SongRowProps) {
  const { play, like } = useSongActions();
  const isLiked = useLibraryStore((s) => s.isLiked(song.id));
  const currentId = usePlayerStore((s) => s.currentSong()?.id);
  const [menuOpen, setMenuOpen] = useState(false);
  const active = currentId === song.id;

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Play ${song.title} by ${song.artist}`}
        onPress={onPress ?? (() => play(song, context))}
        onLongPress={() => setMenuOpen(true)}
        style={(s) => ({
          flexDirection: 'row',
          alignItems: 'center',
          gap: spacing.sm,
          height: sizes.songRowHeight,
          paddingHorizontal: spacing.base,
          opacity: s.pressed ? 0.7 : 1,
        })}>
        {typeof index === 'number' ? (
          <View style={{ width: 28, alignItems: 'center' }}>
            <Text variant="bodySm" color={active ? 'accent' : 'muted'}>
              {index}
            </Text>
          </View>
        ) : (
          <Artwork uri={song.thumbnail} size={sizes.songRowThumb} radius={8} />
        )}

        <View style={{ flex: 1, justifyContent: 'center' }}>
          <Text variant="titleSm" color={active ? 'accent' : 'ink'} numberOfLines={1}>
            {song.title}
          </Text>
          <Text variant="bodySm" color="body" numberOfLines={1}>
            {song.artist}
          </Text>
        </View>

        {trailing}

        {song.duration ? (
          <Text variant="caption" color="muted">
            {song.duration}
          </Text>
        ) : null}

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={isLiked ? 'Unlike' : 'Like'}
          hitSlop={8}
          onPress={() => like(song)}>
          <Heart size={18} color={isLiked ? colors.accent : colors.muted} fill={isLiked ? colors.accent : 'transparent'} />
        </Pressable>

        <Pressable accessibilityRole="button" accessibilityLabel="More options" hitSlop={8} onPress={() => setMenuOpen(true)}>
          <Ellipsis size={20} color={colors.body} />
        </Pressable>
      </Pressable>

      <SongMenu song={menuOpen ? song : null} visible={menuOpen} onClose={() => setMenuOpen(false)} />
    </>
  );
}

export default SongRow;
