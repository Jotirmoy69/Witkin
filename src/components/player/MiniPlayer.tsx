/**
 * MiniPlayer — the persistent now-playing bar (Figma "Home Page" mini-player).
 * A charcoal pill floating above the bottom tab bar on mobile (full-width dark
 * bar on wide screens). A cream-body vinyl disk, the track title/artist, then the
 * Figma control trio: repeat · play/pause · overflow (⋮). Tap the track to open
 * Now Playing; the ⋮ opens the song context menu.
 */

import { haptics } from '@/lib/haptics';
import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { EllipsisVertical, Pause, Play, Repeat, Repeat1 } from 'lucide-react-native';

import { squircle } from '@/components/ui/Squircle';
import { OutputDevice } from '@/components/player/OutputDevice';
import { Artwork } from '@/components/ui/Artwork';
import { IconButton } from '@/components/ui/Button';
import { IconSwap } from '@/components/ui/IconSwap';
import { PressableScale } from '@/components/ui/PressableScale';
import { SongMenu } from '@/components/ui/SongMenu';
import { Text } from '@/components/ui/Text';
import { useBluetoothName } from '@/hooks/useBluetoothName';
import { colors, rounded, shadows, sizes, spacing } from '@/design/tokens';
import { useOutputStore } from '@/store/outputStore';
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
  const bluetooth = useBluetoothName();
  const elsewhere = useOutputStore((s) => s.elsewhere?.name);
  const device = elsewhere ?? bluetooth;

  if (!song) return null;

  const bar = squircle({
          marginHorizontal: wide ? 0 : spacing.base,
          marginBottom: wide ? 0 : spacing.xs,
          borderRadius: wide ? 0 : rounded.mini,
          backgroundColor: colors.miniSurface,
          borderWidth: wide ? 0 : 0.5,
          borderColor: colors.miniStroke,
          overflow: 'hidden',
          flexDirection: 'row',
          alignItems: 'center',
          gap: spacing.sm,
          paddingHorizontal: spacing.sm,
          paddingVertical: spacing.xs,
          ...(wide ? {} : shadows.float),
        });

  return (
    <>
      <Animated.View
        entering={FadeInDown.duration(300)}
        style={bar.style}>
        {bar.fill}
        <PressableScale
          scale={0.98}
          accessibilityRole="button"
          accessibilityLabel="Open now playing"
          onPress={() => router.navigate('/now-playing')}
          style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flex: 1, minWidth: 0 }}>
          <Animated.View key={song.id} entering={FadeIn.duration(250)}>
            <Artwork uri={song.thumbnail} size={sizes.miniThumb - 8} tone="dark" />
          </Animated.View>
          <Animated.View key={`text-${song.id}`} entering={FadeIn.duration(250)} style={{ flex: 1, minWidth: 0 }}>
            <Text variant="titleSm" color="ink" numberOfLines={1} ellipsizeMode="tail" style={{ flexShrink: 1 }}>
              {song.title}
            </Text>
            {/* While another device is playing, its name takes the artist's line. */}
            {device ? (
              <View style={{ flexDirection: 'row' }}>
                <OutputDevice name={device} remote={!!elsewhere} />
              </View>
            ) : (
              <Text
                variant="caption"
                color="ink"
                numberOfLines={1}
                ellipsizeMode="tail"
                style={{ flexShrink: 1 }}>
                {song.artist}
              </Text>
            )}
          </Animated.View>
        </PressableScale>

        <IconButton label={`Repeat ${repeat}`} onPress={cycleRepeat}>
          <IconSwap id={repeat}>
            {repeat === 'one' ? (
              <Repeat1 size={20} color={colors.primary} />
            ) : (
              <Repeat size={20} color={repeat === 'all' ? colors.primary : colors.muted} />
            )}
          </IconSwap>
        </IconButton>
        <IconButton label={isPlaying ? 'Pause' : pendingPlay ? 'Loading' : 'Play'} onPress={() => {
          haptics.impact();
          togglePlay();
        }}>
          {pendingPlay ? (
            <ActivityIndicator size="small" color={colors.primary} />
          ) : (
            <IconSwap id={isPlaying ? 'pause' : 'play'}>
              {isPlaying ? (
                <Pause size={22} color={colors.primary} fill={colors.primary} />
              ) : (
                <Play size={22} color={colors.primary} fill={colors.primary} />
              )}
            </IconSwap>
          )}
        </IconButton>
        <IconButton label="More options" onPress={() => setMenuOpen(true)}>
          <EllipsisVertical size={20} color={colors.primary} />
        </IconButton>
      </Animated.View>

      <SongMenu song={song} visible={menuOpen} onClose={() => setMenuOpen(false)} />
    </>
  );
}

export default MiniPlayer;
