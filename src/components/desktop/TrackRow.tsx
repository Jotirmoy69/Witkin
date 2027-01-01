/** TrackRow — a song in a list: its number turns into Play under the pointer, or dances while it plays. */

import { EllipsisVertical, Pause, Play, X } from 'lucide-react-native';
import { memo, useState } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';

import { BarButton } from '@/components/desktop/BarButton';
import { EqualizerBars } from '@/components/desktop/EqualizerBars';
import { AT_ONCE, onRightClick, touch, useHover } from '@/components/desktop/useHover';
import { Artwork } from '@/components/ui/Artwork';
import { LikeButton } from '@/components/ui/LikeButton';
import { usePressScale } from '@/components/ui/PressableScale';
import { SongMenu } from '@/components/ui/SongMenu';
import { Text } from '@/components/ui/Text';
import { colors, rounded, spacing } from '@/design/tokens';
import { useSongActions } from '@/hooks/useSongActions';
import { useLikesStore } from '@/store/likesStore';
import { usePlayerStore } from '@/store/playerStore';
import type { Song } from '@/types';

export interface TrackRowProps {
  song: Song;
  context?: Song[];
  /** Left out in the side panel, where there is no room for it. */
  number?: number;
  onRemove?: () => void;
}

export const TrackRow = memo(function TrackRow({ song, context, number, onRemove }: TrackRowProps) {
  const { play } = useSongActions();
  const current = usePlayerStore((s) => s.currentSong()?.id === song.id);
  const playing = usePlayerStore((s) => s.isPlaying) && current;
  const liked = useLikesStore((s) => s.songs.some((item) => item.id === song.id));
  const { hover, over, handlers } = useHover();
  const press = usePressScale({ scale: 0.985, dim: 0.9 });
  const [menuOpen, setMenuOpen] = useState(false);

  const light = useAnimatedStyle(() => ({ opacity: hover.get() * 0.8 }));
  const Icon = playing ? Pause : Play;

  return (
    <Animated.View {...handlers} {...onRightClick(() => setMenuOpen(true))} style={press.animatedStyle}>
      <Animated.View pointerEvents="none" style={[{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, borderRadius: rounded.sm + 2, backgroundColor: colors.accentFaint }, light]} />
      <View style={{ height: 56, flexDirection: 'row', alignItems: 'center', paddingRight: spacing.xxs }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${playing ? 'Pause' : 'Play'} ${song.title} by ${song.artist}`}
          onPress={() => (current ? usePlayerStore.getState().togglePlay() : play(song, context))}
          {...AT_ONCE}
          onPressIn={press.pressIn}
          onPressOut={press.pressOut}
          style={{ flex: 1, minWidth: 0, height: '100%', flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingLeft: spacing.xs }}>
          {number ? (
            <View style={{ width: 24, alignItems: 'center' }}>
              {over ? (
                <Icon size={15} color={colors.ink} fill={colors.ink} />
              ) : current ? (
                <EqualizerBars playing={playing} />
              ) : (
                <Text variant="bodySm" color="body" style={{ fontVariant: ['tabular-nums'] }}>
                  {number}
                </Text>
              )}
            </View>
          ) : null}
          <Artwork uri={song.thumbnail} size={40} radius={rounded.xs + 2} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text variant="titleSm" numberOfLines={1} style={current ? { fontWeight: '700' } : undefined}>
              {song.title}
            </Text>
            <Text variant="caption" color={over ? 'ink' : 'body'} numberOfLines={1}>
              {song.artist}
            </Text>
          </View>
          {!number && current ? <EqualizerBars playing={playing} /> : null}
        </Pressable>
        {number ? (
          <>
            <View style={{ opacity: touch || over || liked ? 1 : 0 }}>
              <LikeButton song={song} size={16} />
            </View>
            <Text variant="caption" color="body" style={{ width: 44, textAlign: 'right', fontVariant: ['tabular-nums'] }}>
              {song.duration}
            </Text>
          </>
        ) : null}
        <View style={{ opacity: touch || over || menuOpen ? 1 : 0, flexDirection: 'row' }}>
          {onRemove ? (
            <BarButton label="Remove" size={30} tipEnd onPress={onRemove}>
              <X size={16} color={colors.body} />
            </BarButton>
          ) : (
            <BarButton label={`More options for ${song.title}`} size={30} tipEnd onPress={() => setMenuOpen(true)}>
              <EllipsisVertical size={16} color={colors.body} />
            </BarButton>
          )}
        </View>
      </View>
      <SongMenu song={song} visible={menuOpen} onClose={() => setMenuOpen(false)} />
    </Animated.View>
  );
});
