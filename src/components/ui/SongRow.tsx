import { EllipsisVertical } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Artwork } from '@/components/ui/Artwork';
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
}

export function SongRow({
  song,
  context,
  index,
  onPress,
  trailing,
}: SongRowProps) {
  const { play } = useSongActions();
  const currentId = usePlayerStore((s) => s.currentSong()?.id);
  const [menuOpen, setMenuOpen] = useState(false);

  const active = currentId === song.id;

  return (
    <>
      {/* OUTER ROW */}
      <View
        style={{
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
        }}
      >
        <Artwork
                uri={song.thumbnail}
                size={sizes.miniThumb - 8}
                tone="light"
              />
        {/* LEFT CONTENT (CRITICAL FIX: minWidth:0 wrapper chain) */}
        <View style={{ flex: 1, minWidth: 0, overflow: 'hidden', padding: spacing.xs }}>
          <Pressable
            onPress={onPress ?? (() => play(song, context))}
            onLongPress={() => setMenuOpen(true)}
            accessibilityRole="button"
            accessibilityLabel={`Play ${song.title} by ${song.artist}`}
            style={(state) => ({
              flexDirection: 'row',
              alignItems: 'center',
              flex: 1,
              minWidth: 0,
              gap: spacing.sm,
              opacity: state.pressed ? 0.7 : 1,
            })}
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
        <Pressable
          onPress={() => setMenuOpen(true)}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel={`More options for ${song.title}`}
          style={(state) => ({
            padding: 4,
            marginLeft: spacing.sm,
            opacity: state.pressed ? 0.6 : 1,
          })}
        >
          <EllipsisVertical size={20} color={colors.onDarkSoft} />
        </Pressable>
      </View>

      <SongMenu
        song={song}
        visible={menuOpen}
        onClose={() => setMenuOpen(false)}
      />
    </>
  );
}

export default SongRow;
 