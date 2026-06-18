/**
 * MiniPlayer — the persistent now-playing bar (Figma "Home Page" mini-player).
 * A charcoal pill floating above the bottom tab bar on mobile (full-width dark
 * bar on wide screens). A cream-body vinyl disk, the track title/artist, then the
 * Figma control trio: repeat · play/pause · overflow (⋮). Tap the track to open
 * Now Playing; the ⋮ opens the song context menu.
 */

import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';
import { EllipsisVertical, Pause, Play, Repeat, Repeat1 } from 'lucide-react-native';

import { Artwork } from '@/components/ui/Artwork';
import { IconButton } from '@/components/ui/Button';
import { SongMenu } from '@/components/ui/SongMenu';
import { Text } from '@/components/ui/Text';
import { colors, rounded, shadows, sizes, spacing } from '@/design/tokens';
import { usePlayerStore } from '@/store/playerStore';

export interface MiniPlayerProps {
  /** wide = full-width bottom bar; narrow = floating pill. */
  wide?: boolean;
}

export function MiniPlayer({ wide }: MiniPlayerProps) {
  const song = usePlayerStore((s) => s.currentSong());
  const isPlaying = usePlayerStore((s) => s.isPlaying);
  const pendingPlay = usePlayerStore((s) => s.pendingPlay);
  const repeat = usePlayerStore((s) => s.repeat);
  const togglePlay = usePlayerStore((s) => s.togglePlay);
  const cycleRepeat = usePlayerStore((s) => s.cycleRepeat);

  const [menuOpen, setMenuOpen] = useState(false);

  if (!song) return null;

  return (
    <>
      <View
        style={{
          marginHorizontal: wide ? 0 : spacing.base,
          marginBottom: wide ? 0 : spacing.xs,
          borderRadius: wide ? 0 : rounded.mini,
          backgroundColor: colors.canvasDeep,
          borderWidth: wide ? 0 : 0.5,
          borderColor: colors.miniStroke,
          overflow: 'hidden',
          flexDirection: 'row',
          alignItems: 'center',
          gap: spacing.sm,
          paddingHorizontal: spacing.sm,
          paddingVertical: spacing.xs,
          ...(wide ? {} : shadows.float),
        }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Open now playing"
          onPress={() => router.navigate('/now-playing')}
          style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flex: 1, minWidth: 0 }}>
          <Artwork uri={song.thumbnail} size={sizes.miniThumb - 8} tone="light" />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text variant="titleSm" color="onDark" numberOfLines={1} ellipsizeMode="tail" style={{ flexShrink: 1 }}>
              {song.title}
            </Text>
            <Text
              variant="caption"
              color="onDarkSoft"
              numberOfLines={1}
              ellipsizeMode="tail"
              style={{ flexShrink: 1 }}>
              {song.artist}
            </Text>
          </View>
        </Pressable>

        <IconButton label={`Repeat ${repeat}`} onPress={cycleRepeat}>
          {repeat === 'one' ? (
            <Repeat1 size={20} color={colors.onDark} />
          ) : (
            <Repeat size={20} color={repeat === 'all' ? colors.onDark : colors.onDarkSoft} />
          )}
        </IconButton>
        <IconButton label={isPlaying ? 'Pause' : pendingPlay ? 'Loading' : 'Play'} onPress={togglePlay}>
          {pendingPlay ? (
            <ActivityIndicator size="small" color={colors.onDark} />
          ) : isPlaying ? (
            <Pause size={22} color={colors.onDark} fill={colors.onDark} />
          ) : (
            <Play size={22} color={colors.onDark} fill={colors.onDark} />
          )}
        </IconButton>
        <IconButton label="More options" onPress={() => setMenuOpen(true)}>
          <EllipsisVertical size={20} color={colors.onDarkSoft} />
        </IconButton>
      </View>

      <SongMenu song={song} visible={menuOpen} onClose={() => setMenuOpen(false)} />
    </>
  );
}

export default MiniPlayer;
