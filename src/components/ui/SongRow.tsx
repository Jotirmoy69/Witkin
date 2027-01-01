import { EllipsisVertical } from 'lucide-react-native';
import { haptics } from '@/lib/haptics';
import { memo, useState } from 'react';
import { Pressable, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { squircle } from '@/components/ui/Squircle';
import { Artwork } from '@/components/ui/Artwork';
import { PressableScale, usePressScale } from '@/components/ui/PressableScale';
import { SongMenu } from '@/components/ui/SongMenu';
import { Text } from '@/components/ui/Text';
import { colors, rounded, shadows, sizes, spacing } from '@/design/tokens';
import { useSongActions } from '@/hooks/useSongActions';
import { usePlayerStore } from '@/store/playerStore';
import type { Song } from '@/types';

export interface SongRowProps {
  song: Song;
  context?: Song[];
  index?: number;
  onPress?: () => void;
  trailing?: React.ReactNode;
  /** In a list whose songs are dragged by holding them; a screen reader moves one place at a time. */
  onNudge?: (by: -1 | 1) => void;
}

const MOVES = [
  { name: 'up', label: 'Move up' },
  { name: 'down', label: 'Move down' },
];

export const SongRow = memo(function SongRow({
  song,
  context,
  index,
  onPress,
  trailing,
  onNudge,
}: SongRowProps) {
  const { play } = useSongActions();
  // Asks only about this song, so a new one redraws two rows and not the whole list.
  const active = usePlayerStore((s) => s.currentSong()?.id === song.id);
  // Undefined until it is first opened: a menu per row is a lot to keep for nothing.
  // After that it stays, so that it can play its way out.
  const [menuOpen, setMenuOpen] = useState<boolean>();

  // The whole card sinks, though only its text area takes the tap.
  const press = usePressScale({ scale: 0.97, dim: 0.92 });

  const card = squircle({
          marginHorizontal: spacing.base,
          marginBottom: spacing.xs,

          flexDirection: 'row',
          alignItems: 'center',

          borderRadius: rounded.mini,
          backgroundColor: colors.canvasDeep,

          borderWidth: active ? 1 : 0.5,
          borderColor: active ? colors.accent : colors.miniStroke,

          paddingHorizontal: spacing.sm,
          paddingVertical: spacing.xs,

          overflow: 'hidden',

          ...shadows.float,
        });

  return (
    <>
      {/* OUTER ROW */}
      <Animated.View
        style={[card.style, press.animatedStyle]}
      >
        {card.fill}
        <Artwork
                uri={song.thumbnail}
                size={sizes.miniThumb - 8}
                tone="light"
              />
        {/* LEFT CONTENT (CRITICAL FIX: minWidth:0 wrapper chain) */}
        <View style={{ flex: 1, minWidth: 0, overflow: 'hidden', padding: spacing.xs }}>
          <Pressable
            onPress={onPress ?? (() => play(song, context))}
            // Holding lifts a song that can be dragged; its menu is behind the three dots.
            onLongPress={onNudge ? undefined : () => {
              haptics.longPress();
              setMenuOpen(true);
            }}
            accessibilityActions={onNudge ? MOVES : undefined}
            onAccessibilityAction={onNudge ? ({ nativeEvent }) => onNudge(nativeEvent.actionName === 'up' ? -1 : 1) : undefined}
            onPressIn={press.pressIn}
            onPressOut={press.pressOut}
            accessibilityRole="button"
            accessibilityLabel={`Play ${song.title} by ${song.artist}`}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              flex: 1,
              minWidth: 0,
              gap: spacing.sm,
            }}
          >


              

            {/* TEXT BLOCK (CRITICAL FIX AREA) */}
            <View style={{ flex: 1, minWidth: 0, overflow: 'hidden' }}>
              <Text
                variant="titleSm"
                color="onDark"
                numberOfLines={1}
                ellipsizeMode="tail"
                style={{
                  flexShrink: 1,
                  minWidth: 0,
                }}
              >
                {song.title}
              </Text>

              <Text
                variant="caption"
                color="onDarkSoft"
                numberOfLines={1}
                ellipsizeMode="tail"
                style={{
                  flexShrink: 1,
                  minWidth: 0,
                }}
              >
                {song.artist}
              </Text>
            </View>
          </Pressable>
        </View>

        {/* TRAILING SLOT */}
        {trailing}

        {/* DURATION */}
        {song.duration ? (
          <Text
            variant="caption"
            color="onDarkSoft"
            style={{
              marginLeft: spacing.sm,
              flexShrink: 0,
            }}
          >
            {song.duration}
          </Text>
        ) : null}

        {/* MENU */}
        <PressableScale
          onPress={() => setMenuOpen(true)}
          hitSlop={10}
          scale={0.85}
          dim={0.6}
          accessibilityRole="button"
          accessibilityLabel={`More options for ${song.title}`}
          style={{
            padding: 4,
            marginLeft: spacing.sm,
          }}
        >
          <EllipsisVertical size={20} color={colors.onDarkSoft} />
        </PressableScale>
      </Animated.View>

      {menuOpen === undefined ? null : <SongMenu song={song} visible={menuOpen} onClose={() => setMenuOpen(false)} />}
    </>
  );
});

export default SongRow;
 