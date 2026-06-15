/**
 * NowPlayingScreen — the full-screen player modal. Large artwork, seekable
 * progress with time labels, transport (PlayerControls), an animated like
 * heart, and a volume slider. Swipe down to dismiss (gesture-handler +
 * Reanimated).
 */

import { router } from 'expo-router';
import { useEffect } from 'react';
import { Pressable, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronDown, Heart, ListMusic, Radio, Volume2 } from 'lucide-react-native';

import { Artwork } from '@/components/ui/Artwork';
import { IconButton } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { PlayerControls } from '@/components/player/PlayerControls';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { Slider } from '@/components/ui/Slider';
import { Text } from '@/components/ui/Text';
import { formatDuration } from '@/api/youtube';
import { colors, rounded, spacing } from '@/design/tokens';
import { useSongActions } from '@/hooks/useSongActions';
import { useLibraryStore } from '@/store/libraryStore';
import { usePlayerStore } from '@/store/playerStore';

export function NowPlayingScreen() {
  const insets = useSafeAreaInsets();
  const song = usePlayerStore((s) => s.currentSong());
  const position = usePlayerStore((s) => s.position);
  const duration = usePlayerStore((s) => s.duration);
  const volume = usePlayerStore((s) => s.volume);
  const isBuffering = usePlayerStore((s) => s.isBuffering);
  const seekTo = usePlayerStore((s) => s.seekTo);
  const setVolume = usePlayerStore((s) => s.setVolume);

  const isLiked = useLibraryStore((s) => (song ? s.isLiked(song.id) : false));
  const { like, startRadio } = useSongActions();

  const translateY = useSharedValue(0);
  const heartScale = useSharedValue(1);

  useEffect(() => {
    heartScale.value = withSpring(isLiked ? 1.25 : 1, { damping: 6 });
    const t = setTimeout(() => {
      heartScale.value = withSpring(1);
    }, 160);
    return () => clearTimeout(t);
  }, [isLiked, heartScale]);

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
  const heartStyle = useAnimatedStyle(() => ({ transform: [{ scale: heartScale.value }] }));

  if (!song) {
    return <EmptyState title="Nothing playing" message="Pick a song to start listening." actionLabel="Browse" onAction={() => router.back()} />;
  }

  const progress = duration > 0 ? position / duration : 0;

  return (
    <GestureDetector gesture={pan}>
      <Animated.View style={[{ flex: 1, backgroundColor: colors.canvasDeep, paddingTop: insets.top + spacing.xs }, sheetStyle]}>
        {/* Top bar */}
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: spacing.base }}>
          <IconButton label="Close" onPress={() => router.back()}>
            <ChevronDown size={26} color={colors.ink} />
          </IconButton>
          <Text variant="captionUpper" color="body">
            Now Playing
          </Text>
          <IconButton label="Open queue" onPress={() => router.navigate('/queue')}>
            <ListMusic size={22} color={colors.ink} />
          </IconButton>
        </View>

        <View style={{ flex: 1, paddingHorizontal: spacing.lg, justifyContent: 'center', gap: spacing.xl }}>
          {/* Artwork */}
          <View style={{ alignItems: 'center' }}>
            <Artwork uri={song.thumbnail} size={300} radius={rounded.xl} />
          </View>

          {/* Title + like */}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.base }}>
            <View style={{ flex: 1 }}>
              <Text variant="displaySm" numberOfLines={1}>
                {song.title}
              </Text>
              <Text variant="titleSm" color="body" numberOfLines={1}>
                {song.artist}
              </Text>
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel={isLiked ? 'Unlike' : 'Like'} onPress={() => like(song)} hitSlop={10}>
              <Animated.View style={heartStyle}>
                <Heart size={28} color={isLiked ? colors.accent : colors.ink} fill={isLiked ? colors.accent : 'transparent'} />
              </Animated.View>
            </Pressable>
          </View>

          {/* Progress */}
          <View style={{ gap: 6 }}>
            <ProgressBar progress={progress} onSeek={(f) => seekTo(f * duration)} showThumb color={colors.ink} />
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Text variant="caption" color="muted">
                {formatDuration(position)}
              </Text>
              <Text variant="caption" color="muted">
                {isBuffering ? 'Buffering…' : formatDuration(duration)}
              </Text>
            </View>
          </View>

          {/* Transport */}
          <PlayerControls />

          {/* Volume + radio */}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.base }}>
            <View style={{ flex: 1 }}>
              <Slider value={volume} onChange={setVolume} icon={<Volume2 size={18} color={colors.body} />} />
            </View>
            <IconButton label="Start radio" onPress={() => startRadio(song)}>
              <Radio size={20} color={colors.body} />
            </IconButton>
          </View>
        </View>
      </Animated.View>
    </GestureDetector>
  );
}

export default NowPlayingScreen;
