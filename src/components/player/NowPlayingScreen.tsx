/**
 * NowPlayingScreen — the full-screen player (Figma "Player"). A large vinyl disk,
 * the left-aligned track title + artist, a seekable progress bar with time labels
 * and a percentage bubble on the thumb, and the transport trio repeat · play ·
 * next. The top-right ⋮ opens the song menu. Swipe down to dismiss.
 */

import { haptics } from '@/lib/haptics';
import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, View, useWindowDimensions } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  Easing,
  FadeIn,
  cancelAnimation,
  runOnJS,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronLeft, EllipsisVertical, MicVocal, Pause, Play, Repeat, Repeat1, Share2, SkipForward } from 'lucide-react-native';

import { LyricsSheet } from '@/components/player/LyricsSheet';
import { DevicesButton } from '@/components/player/DevicesButton';
import { OutputDevice } from '@/components/player/OutputDevice';
import { SleepTimerButton } from '@/components/player/SleepTimer';
import { Artwork, useShowsPoster } from '@/components/ui/Artwork';
import { EmptyState } from '@/components/ui/EmptyState';
import { IconSwap } from '@/components/ui/IconSwap';
import { LikeButton } from '@/components/ui/LikeButton';
import { PressableScale } from '@/components/ui/PressableScale';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { SongMenu } from '@/components/ui/SongMenu';
import { Text } from '@/components/ui/Text';
import { formatDuration } from '@/api/youtube';
import { useBrowseLinks } from '@/hooks/useBrowseLinks';
import { project, rubberband, springs } from '@/design/motion';
import { useDesktopLayout } from '@/hooks/useResponsive';
import { isDesktop } from '@/desktop/bridge';
import { useBluetoothName } from '@/hooks/useBluetoothName';
import { shareSong } from '@/lib/shareSong';
import { colors, rounded, spacing } from '@/design/tokens';
import { useOutputStore } from '@/store/outputStore';
import { usePlayerStore } from '@/store/playerStore';

/** Smaller only where the screen is too low for it. */
const COVER = 270;
/** On a tablet, where the bar under the page has the buttons and the song line. */
const TABLET_COVER = 560;

export function NowPlayingScreen() {
  const [room, setRoom] = useState({ width: COVER * 2, height: COVER * 2 });
  const tablet = useDesktopLayout() && !isDesktop;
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

  const { openArtist } = useBrowseLinks();
  const [menuOpen, setMenuOpen] = useState(false);
  const [lyricsOpen, setLyricsOpen] = useState(false);
  const device = useBluetoothName();
  const elsewhere = useOutputStore((s) => s.elsewhere !== null);
  const rotation = useSharedValue(0);

  useEffect(() => {
    if (isPlaying) {
      // Carry on from the angle it stopped at, one full turn per loop.
      rotation.value %= 1;
      rotation.value = withRepeat(withTiming(rotation.value + 1, { duration: 12000, easing: Easing.linear }), -1, false);
    } else {
      cancelAnimation(rotation);
    }
    return () => cancelAnimation(rotation);
  }, [isPlaying, rotation]);

  const { height: windowHeight } = useWindowDimensions();
  const reduced = useReducedMotion();

  // The artwork sits back while paused and comes forward when music plays.
  const lifted = isPlaying || pendingPlay;
  const artScale = useSharedValue(lifted ? 1 : 0.84);
  useEffect(() => {
    artScale.value = withSpring(lifted ? 1 : 0.84, springs.sheet);
  }, [lifted, artScale]);
  const artStyle = useAnimatedStyle(() => ({ transform: [{ scale: reduced ? 1 : artScale.value }] }));

  const dismiss = useCallback(() => router.back(), []);
  const translateY = useSharedValue(0);
  const dragStart = useSharedValue(0);
  const pan = Gesture.Pan()
    .activeOffsetY(12)
    .onStart(() => {
      cancelAnimation(translateY);
      dragStart.value = translateY.value;
    })
    .onUpdate((e) => {
      const y = dragStart.value + e.translationY;
      translateY.value = y < 0 ? rubberband(y, windowHeight) * 0.3 : y;
    })
    .onEnd((e) => {
      if (translateY.value + project(e.velocityY) > windowHeight * 0.35) {
        translateY.value = withSpring(
          windowHeight,
          { ...springs.smooth, velocity: e.velocityY, overshootClamping: true },
          (finished) => {
            'worklet';
            if (finished) runOnJS(dismiss)();
          },
        );
      } else {
        translateY.value = withSpring(0, { ...springs.sheet, velocity: e.velocityY });
      }
    });
  const sheetStyle = useAnimatedStyle(() => {
    const radius = Math.max(0, Math.min(32, translateY.value));
    return { borderTopLeftRadius: radius, borderTopRightRadius: radius, transform: [{ translateY: translateY.value }] };
  });
  const showsPoster = useShowsPoster(song?.thumbnail);
  const diskStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${rotation.value * 360}deg` }] }));

  if (!song) {
    return <EmptyState title="Nothing playing" message="Pick a song to start listening." actionLabel="Browse" onAction={() => router.back()} />;
  }

  const progress = duration > 0 ? position / duration : 0;
  const space = tablet ? Math.min(room.width - spacing.md * 2, room.height - spacing.xl) : room.height - spacing.base;
  const cover = Math.round(Math.min(tablet ? TABLET_COVER : COVER, Math.max(space, 96)));
  const percent = `${Math.round(progress * 100)}%`;

  return (
    <GestureDetector gesture={pan}>
      <Animated.View style={[{ flex: 1, backgroundColor: colors.canvas, paddingTop: insets.top + spacing.xs }, sheetStyle]}>
        {/* Top bar — back on the left, ⋮ on the right */}
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: spacing.md, height: 48 }}>
          <PressableScale scale={0.86} dim={0.7} accessibilityRole="button" accessibilityLabel="Back" hitSlop={10} onPress={() => router.back()}>
            <ChevronLeft size={26} color={colors.ink} />
          </PressableScale>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
            <SleepTimerButton />
            <PressableScale scale={0.86} dim={0.7} accessibilityRole="button" accessibilityLabel="Lyrics" hitSlop={8} onPress={() => setLyricsOpen(true)}>
              <MicVocal size={23} color={colors.ink} />
            </PressableScale>
            {song.source === 'local' ? null : (
              <PressableScale scale={0.86} dim={0.7} accessibilityRole="button" accessibilityLabel="Share" hitSlop={8} onPress={() => void shareSong(song)}>
                <Share2 size={22} color={colors.ink} />
              </PressableScale>
            )}
            <PressableScale scale={0.86} dim={0.7} accessibilityRole="button" accessibilityLabel="More options" hitSlop={10} onPress={() => setMenuOpen(true)}>
              <EllipsisVertical size={24} color={colors.ink} />
            </PressableScale>
          </View>
        </View>

        {/* Artwork — large vinyl, vertically centred in the upper area */}
        <View onLayout={(e) => setRoom(e.nativeEvent.layout)} style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          {/* A vinyl spins; a cover stays still. */}
          <Animated.View style={artStyle}>
            <Animated.View key={song.id} entering={FadeIn.duration(300)}>
              <Animated.View style={showsPoster ? undefined : diskStyle}>
                <Artwork uri={song.thumbnail} size={cover} />
              </Animated.View>
            </Animated.View>
          </Animated.View>
        </View>

        {/* Title + artist (left-aligned), with the heart beside them */}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.md, marginBottom: spacing.lg }}>
          <Animated.View key={`title-${song.id}`} entering={FadeIn.duration(300)} style={{ flex: 1, minWidth: 0 }}>
            <Text variant="displayLg" numberOfLines={1}>
              {song.title}
            </Text>
            <PressableScale
              accessibilityRole="link"
              accessibilityLabel={`Go to ${song.artist}`}
              hitSlop={8}
              onPress={() => openArtist(song)}
              style={{ alignSelf: 'flex-start', maxWidth: '100%', marginTop: 2 }}>
              <Text variant="titleMd" color="muted" numberOfLines={1}>
                {song.artist}
              </Text>
            </PressableScale>
          </Animated.View>
          <LikeButton song={song} size={28} />
        </View>

        {tablet ? null : (
          <>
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
                paddingBottom: spacing.base,
              }}>
              <PressableScale scale={0.86} dim={0.7} accessibilityRole="button" accessibilityLabel={`Repeat ${repeat}`} hitSlop={10} onPress={cycleRepeat}>
                <IconSwap id={repeat}>
                  {repeat === 'one' ? (
                    <Repeat1 size={26} color={colors.ink} />
                  ) : (
                    <Repeat size={26} color={repeat === 'all' ? colors.ink : colors.muted} />
                  )}
                </IconSwap>
              </PressableScale>

              <PressableScale scale={0.86} dim={0.7}
                accessibilityRole="button"
                accessibilityLabel={isPlaying ? 'Pause' : pendingPlay ? 'Loading' : 'Play'}
                onPress={() => {
                  haptics.impact();
                  togglePlay();
                }}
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
                ) : (
                  <IconSwap id={isPlaying ? 'pause' : 'play'}>
                    {isPlaying ? (
                      <Pause size={30} color={colors.onPrimary} fill={colors.onPrimary} />
                    ) : (
                      <Play size={30} color={colors.onPrimary} fill={colors.onPrimary} style={{ marginLeft: 3 }} />
                    )}
                  </IconSwap>
                )}
              </PressableScale>

              <PressableScale scale={0.86} dim={0.7} accessibilityRole="button" accessibilityLabel="Next" hitSlop={10} onPress={() => {
                haptics.impact();
                next();
              }}>
                <SkipForward size={28} color={colors.ink} fill={colors.ink} />
              </PressableScale>
            </View>
          </>
        )}

        {/* Where the sound is going. The row keeps its height, so nothing jumps. */}
        <View style={{ height: 20, flexDirection: 'row', justifyContent: 'center', gap: spacing.base, paddingHorizontal: spacing.xl, marginBottom: insets.bottom + spacing.base }}>
          {device && !elsewhere ? <OutputDevice name={device} size={14} /> : null}
          <DevicesButton />
        </View>

        <SongMenu song={song} visible={menuOpen} onClose={() => setMenuOpen(false)} />
        <LyricsSheet song={song} visible={lyricsOpen} onClose={() => setLyricsOpen(false)} />
      </Animated.View>
    </GestureDetector>
  );
}

export default NowPlayingScreen;
