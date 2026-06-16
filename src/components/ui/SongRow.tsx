/**
 * SongRow — a track row for lists (search results, liked songs, queue, album,
 * home history). Witkin design: each row is its own soft light card with a vinyl
 * thumbnail, title + artist, and a trailing vertical "⋮" that opens the SongMenu.
 *
 * Tapping the row plays it (within an optional context queue); long-press also
 * opens the menu. Like / queue / radio all live inside the menu (faithful to the
 * Figma, which shows only the ⋮ affordance on a row). Self-contained so every
 * list gets full actions.
 */

import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { EllipsisVertical } from 'lucide-react-native';

import { Artwork } from '@/components/ui/Artwork';
import { SongMenu } from '@/components/ui/SongMenu';
import { Text } from '@/components/ui/Text';
import { colors, rounded, shadows, sizes, spacing } from '@/design/tokens';
import { useSongActions } from '@/hooks/useSongActions';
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
  const { play } = useSongActions();
  const currentId = usePlayerStore((s) => s.currentSong()?.id);
  const [menuOpen, setMenuOpen] = useState(false);
  const active = currentId === song.id;

  return (
    <>
      {/* The row is a flex CARD, not a button. The tap-to-play surface and the ⋮
          control are SIBLINGS inside it — on react-native-web each Pressable
          becomes a real <button>, and a <button> may not contain another
          <button> (invalid DOM → LogBox error + scroll glitches). */}
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: spacing.sm,
          height: sizes.songRowHeight,
          marginHorizontal: spacing.base,
          marginBottom: spacing.xs,
          paddingHorizontal: spacing.sm,
          borderRadius: rounded.card,
          backgroundColor: active ? colors.surfaceStrong : colors.surfaceCard,
          borderWidth: 0.5,
          borderColor: colors.hairlineStrong,
          ...shadows.card,
        }}>
        {/* Tap-to-play surface — fills the row's leading area. */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Play ${song.title} by ${song.artist}`}
          onPress={onPress ?? (() => play(song, context))}
          onLongPress={() => setMenuOpen(true)}
          style={(s) => ({
            flex: 1,
            flexDirection: 'row',
            alignItems: 'center',
            gap: spacing.sm,
            minWidth: 0,
            opacity: s.pressed ? 0.6 : 1,
          })}>
          {typeof index === 'number' ? (
            <View style={{ width: sizes.vinylThumb, alignItems: 'center' }}>
              <Text variant="titleSm" color={active ? 'accent' : 'muted'}>
                {index}
              </Text>
            </View>
          ) : (
            <Artwork uri={song.thumbnail} size={sizes.vinylThumb} />
          )}

          <View style={{ flex: 1, justifyContent: 'center', minWidth: 0 }}>
            <Text variant="titleSm" color="ink" numberOfLines={1} ellipsizeMode="tail" style={{ flexShrink: 1 }}>
              {song.title}
            </Text>
            <Text
              variant="caption"
              color="body"
              numberOfLines={1}
              ellipsizeMode="tail"
              style={{ marginTop: 1, flexShrink: 1 }}>
              {song.artist}
            </Text>
          </View>
        </Pressable>

        {trailing}

        {song.duration ? (
          <Text variant="caption" color="muted" numberOfLines={1} ellipsizeMode="tail" style={{ flexShrink: 0 }}>
            {song.duration}
          </Text>
        ) : null}

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`More options for ${song.title}`}
          hitSlop={10}
          onPress={() => setMenuOpen(true)}
          style={(s) => ({ padding: 4, opacity: s.pressed ? 0.5 : 1 })}>
          <EllipsisVertical size={20} color={colors.body} />
        </Pressable>
      </View>

      <SongMenu song={menuOpen ? song : null} visible={menuOpen} onClose={() => setMenuOpen(false)} />
    </>
  );
}

export default SongRow;
