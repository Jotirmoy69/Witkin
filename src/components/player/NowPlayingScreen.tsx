/**
 * NowPlayingScreen — the full-screen player (Figma "Player"). A large vinyl disk,
 * the left-aligned track title + artist, a seekable progress bar with time labels
 * and a percentage bubble on the thumb, and the transport trio repeat · play ·
 * next. The top-right ⋮ opens the song menu. Swipe down to dismiss.
 */

import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  Easing,
  cancelAnimation,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronLeft, EllipsisVertical, Pause, Play, Repeat, Repeat1, SkipForward } from 'lucide-react-native';

import { Artwork, useShowsPoster } from '@/components/ui/Artwork';
import { EmptyState } from '@/components/ui/EmptyState';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { SongMenu } from '@/components/ui/SongMenu';
import { Text } from '@/components/ui/Text';
import { formatDuration } from '@/api/youtube';
import { colors, rounded, spacing } from '@/design/tokens';
import { usePlayerStore } from '@/store/playerStore';

export function NowPlayingScreen() {
  const insets = useSafeAreaInsets();
  const song = usePlayerStore((s) => s.currentSong());
  const position = usePlayerStore((s) => s.position);
  const duration = usePlayerStore((s) => s.duration);
  const isPlaying = usePlayerStore((s) => s.isPlaying);
  const isBuffering = usePlayerStore((s) => s.isBuffering);
  const pendingPlay = usePlayerStore((s) => s.pendingPlay);
  const repeat = usePlayerStore((s) => s.repeat);
  const seekTo = usePlayerStore((s) => s.seekTo);
  const togglePlay = usePlayerStore((s) => s.togglePlay);
  const cycleRepeat = usePlayerStore((s) => s.cycleRepeat);
  const next = usePlayerStore((s) => s.next);

  const [menuOpen, setMenuOpen] = useState(false);
  const rotation = useSharedValue(0);

  useEffect(() => {
    if (isPlaying) {
      rotation.value = withRepeat(withTiming(1, { duration: 12000, easing: Easing.linear }), -1, false);
    } else {
      cancelAnimation(rotation);
    }
    return () => cancelAnimation(rotation);
  }, [isPlaying, rotation]);

  const translateY = useSharedValue(0);
  const pan = Gesture.Pan()
    .activeOffsetY(12)
    .onUpdate((e) => {
      translateY.value = Math.max(0, e.translationY);
    })
    .onEnd((e) => {
      if (e.translationY > 140 || e.velocityY > 800) {
        translateY.value = withTiming(800, { duration: 180 }, () => runOnJS(router.back)());
      } else {
        translateY.value = withSpring(0);
      }
    });
  const sheetStyle = useAnimatedStyle(() => ({ transform: [{ translateY: translateY.value }] }));
  const showsPoster = useShowsPoster(song?.thumbnail);
  const diskStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${rotation.value * 360}deg` }] }));

  if (!song) {
    return <EmptyState title="Nothing playing" message="Pick a song to start listening." actionLabel="Browse" onAction={() => router.back()} />;
  }

  const progress = duration > 0 ? position / duration : 0;
  const percent = `${Math.round(progress * 100)}%`;

  return (
    <GestureDetector gesture={pan}>
      <Animated.View style={[{ flex: 1, backgroundColor: colors.canvas, paddingTop: insets.top + spacing.xs }, sheetStyle]}>
        {/* Top bar — back on the left, ⋮ on the right */}
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: spacing.md, height: 48 }}>
          <Pressable accessibilityRole="button" accessibilityLabel="Back" hitSlop={10} onPress={() => router.back()}>
            <ChevronLeft size={26} color={colors.ink} />
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="More options" hitSlop={10} onPress={() => setMenuOpen(true)}>
            <EllipsisVertical size={24} color={colors.ink} />
          </Pressable>
        </View>

        {/* Artwork — large vinyl, vertically centred in the upper area */}
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          {/* A vinyl spins; a cover stays still. */}
          <Animated.View style={showsPoster ? undefined : diskStyle}>
            <Artwork uri={song.thumbnail} size={270} />
          </Animated.View>
        </View>

        {/* Title + artist (left-aligned) */}
        <View style={{ paddingHorizontal: spacing.md, marginBottom: spacing.lg }}>
          <Text variant="displayLg" numberOfLines={1}>
            {song.title}
          </Text>
          <Text variant="titleMd" color="muted" numberOfLines={1} style={{ fontSize: 18, marginTop: 2 }}>
            {song.artist}
          </Text>
        </View>

        {/* Progress */}
        <View style={{ paddingHorizontal: spacing.md, marginBottom: spacing.lg }}>
          <ProgressBar
            progress={progress}
            onSeek={(f) => seekTo(f * duration)}
            showThumb
            thumbLabel={percent}
            height={4}
            color={colors.ink}
          />
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 }}>
            <Text variant="caption" color="ink" style={{ fontVariant: ['tabular-nums'] }}>
              {formatDuration(position)}
            </Text>
            <Text variant="caption" color="ink" style={{ fontVariant: ['tabular-nums'] }}>
              {isBuffering ? 'Buffering…' : formatDuration(duration)}
            </Text>
          </View>
        </View>

        {/* Transport — repeat · play · next */}
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            paddingHorizontal: spacing.xl,
            paddingBottom: insets.bottom + spacing.xl,
          }}>
          <Pressable accessibilityRole="button" accessibilityLabel={`Repeat ${repeat}`} hitSlop={10} onPress={cycleRepeat}>
            {repeat === 'one' ? (
              <Repeat1 size={26} color={colors.ink} />
            ) : (
              <Repeat size={26} color={repeat === 'all' ? colors.ink : colors.muted} />
            )}
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={isPlaying ? 'Pause' : pendingPlay ? 'Loading' : 'Play'}
            onPress={togglePlay}
            style={{
              width: 72,
              height: 72,
              borderRadius: rounded.full,
              backgroundColor: colors.ink,
              alignItems: 'center',
              justifyContent: 'center',
            }}>
            {pendingPlay ? (
              <ActivityIndicator size="small" color={colors.onPrimary} />
            ) : isPlaying ? (
              <Pause size={30} color={colors.onPrimary} fill={colors.onPrimary} />
            ) : (
              <Play size={30} color={colors.onPrimary} fill={colors.onPrimary} style={{ marginLeft: 3 }} />
            )}
          </Pressable>

          <Pressable accessibilityRole="button" accessibilityLabel="Next" hitSlop={10} onPress={next}>
            <SkipForward size={28} color={colors.ink} fill={colors.ink} />
          </Pressable>
        </View>

        <SongMenu song={song} visible={menuOpen} onClose={() => setMenuOpen(false)} />
      </Animated.View>
    </GestureDetector>
  );
}

export default NowPlayingScreen;
