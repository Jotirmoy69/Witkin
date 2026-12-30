/**
 * LyricsSheet — the words of the current song. Timed lyrics light up line by
 * line and scroll along; tapping a line seeks to it.
 */

import { memo, useCallback, useEffect, useRef, useState } from 'react';
import { ScrollView, View, useWindowDimensions, type LayoutChangeEvent } from 'react-native';
import Animated, {
  FadeIn,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { Pause, Play } from 'lucide-react-native';

import { Button } from '@/components/ui/Button';
import { PressableScale } from '@/components/ui/PressableScale';
import { Sheet } from '@/components/ui/Sheet';
import { Skeleton } from '@/components/ui/Skeleton';
import { Text } from '@/components/ui/Text';
import { springs, timings } from '@/design/motion';
import { colors, rounded, spacing } from '@/design/tokens';
import { useLyrics } from '@/hooks/useLyrics';
import { lineAt, type LyricLine } from '@/lib/lyrics';
import { usePlayerStore } from '@/store/playerStore';
import type { Song } from '@/types';

/** A line lights up slightly before it is sung. */
const LEAD = 0.3;
/** How long after a manual scroll before following again. */
const HANDS_OFF = 3500;

export function LyricsSheet({ song, visible, onClose }: { song: Song; visible: boolean; onClose: () => void }) {
  return (
    <Sheet visible={visible} onClose={onClose} tone="dark">
      <Content song={song} />
    </Sheet>
  );
}

function Content({ song }: { song: Song }) {
  const { height } = useWindowDimensions();
  const lyrics = useLyrics(song);
  const isPlaying = usePlayerStore((s) => s.isPlaying || s.pendingPlay);
  const togglePlay = usePlayerStore((s) => s.togglePlay);

  let body: React.ReactNode;
  if (lyrics.status === 'loading') {
    body = <Loading />;
  } else if (lyrics.status !== 'ready') {
    body = (
      <Message
        title={lyrics.status === 'missing' ? 'No lyrics found' : lyrics.status === 'offline' ? "Can't connect" : 'Lyrics unavailable'}
        message={
          lyrics.status === 'missing'
            ? 'Nobody has added words for this song yet.'
            : lyrics.status === 'offline'
              ? 'Check your internet connection. Lyrics you have opened before still show offline.'
              : 'The lyrics service is not answering. Try again in a moment.'
        }
        onRetry={lyrics.retry}
      />
    );
  } else if (lyrics.lyrics.lines) {
    body = <Synced key={song.id} lines={lyrics.lyrics.lines} from={lyrics.lyrics.from} />;
  } else if (lyrics.lyrics.plain) {
    body = (
      <ScrollView key={song.id} contentContainerStyle={{ paddingHorizontal: spacing.lg, paddingVertical: spacing.base }}>
        <Text variant="displaySm" selectable style={{ color: colors.onDark, fontSize: 20, lineHeight: 32, letterSpacing: -0.45 }}>
          {lyrics.lyrics.plain}
        </Text>
        <Credit from={lyrics.lyrics.from} note="Not time-synced" />
      </ScrollView>
    );
  } else {
    body = <Message title="Instrumental" message="This song has no words." />;
  }

  return (
    <View style={{ height: Math.round(height * 0.72), flexShrink: 1 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.base, paddingHorizontal: spacing.lg, paddingBottom: spacing.sm }}>
        <View style={{ flex: 1 }}>
          <Text variant="titleMd" numberOfLines={1} style={{ color: colors.onDark }}>
            {song.title}
          </Text>
          <Text variant="caption" color="onDarkSoft" numberOfLines={1}>
            {song.artist}
          </Text>
        </View>
        <PressableScale
          scale={0.86}
          dim={0.7}
          accessibilityRole="button"
          accessibilityLabel={isPlaying ? 'Pause' : 'Play'}
          onPress={togglePlay}
          style={{ width: 40, height: 40, borderRadius: rounded.full, backgroundColor: colors.onDark, alignItems: 'center', justifyContent: 'center' }}>
          {isPlaying ? (
            <Pause size={18} color={colors.canvasDeep} fill={colors.canvasDeep} />
          ) : (
            <Play size={18} color={colors.canvasDeep} fill={colors.canvasDeep} style={{ marginLeft: 2 }} />
          )}
        </PressableScale>
      </View>
      <Animated.View key={`${song.id}-${lyrics.status}`} entering={FadeIn.duration(250)} style={{ flex: 1 }}>
        {body}
      </Animated.View>
    </View>
  );
}

function Synced({ lines, from }: { lines: LyricLine[]; from: string }) {
  // Re-renders only when the line changes, not on every position tick.
  const active = usePlayerStore((s) => lineAt(lines, s.position + LEAD));
  const seekTo = usePlayerStore((s) => s.seekTo);
  const reduced = useReducedMotion();

  const scroll = useRef<ScrollView>(null);
  const places = useRef<{ y: number; height: number }[]>([]);
  const viewport = useRef(0);
  const holding = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const settled = useRef(false);
  const [ready, setReady] = useState(0);

  const follow = useCallback(
    (index: number) => {
      const place = places.current[Math.max(0, index)];
      if (!place || !viewport.current || holding.current) return;
      scroll.current?.scrollTo({
        y: Math.max(0, place.y + place.height / 2 - viewport.current * 0.38),
        // The first placement jumps straight there.
        animated: settled.current && !reduced,
      });
      settled.current = true;
    },
    [reduced],
  );

  useEffect(() => follow(active), [active, ready, follow]);
  useEffect(() => () => clearTimeout(timer.current), []);

  const hold = () => {
    clearTimeout(timer.current);
    holding.current = true;
  };
  const release = () => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      holding.current = false;
      follow(lineAt(lines, usePlayerStore.getState().position + LEAD));
    }, HANDS_OFF);
  };

  const place = useCallback(
    (index: number, e: LayoutChangeEvent) => {
      const { y, height } = e.nativeEvent.layout;
      places.current[index] = { y, height };
      // Follow once every line has been measured.
      if (index === lines.length - 1) setReady((n) => n + 1);
    },
    [lines.length],
  );

  const press = useCallback(
    (time: number) => {
      clearTimeout(timer.current);
      holding.current = false;
      seekTo(time);
    },
    [seekTo],
  );

  return (
    <ScrollView
      ref={scroll}
      showsVerticalScrollIndicator={false}
      onLayout={(e) => {
        viewport.current = e.nativeEvent.layout.height;
        setReady((n) => n + 1);
      }}
      onScrollBeginDrag={() => hold()}
      onScrollEndDrag={release}
      onMomentumScrollBegin={() => {
        // Programmatic scrolls also report momentum; only a held finger matters.
        if (holding.current) clearTimeout(timer.current);
      }}
      onMomentumScrollEnd={() => {
        if (holding.current) release();
      }}
      contentContainerStyle={{ paddingHorizontal: spacing.lg, paddingTop: spacing.lg, paddingBottom: spacing.section * 3 }}>
      {lines.map((line, index) => (
        <Line
          key={index}
          index={index}
          text={line.text}
          time={line.time}
          state={index === active ? 'active' : index < active ? 'past' : 'next'}
          onPress={press}
          onPlace={place}
        />
      ))}
      <Credit from={from} />
    </ScrollView>
  );
}

const DIM = { active: 1, past: 0.28, next: 0.45 } as const;

const Line = memo(function Line({
  index,
  text,
  time,
  state,
  onPress,
  onPlace,
}: {
  index: number;
  text: string;
  time: number;
  state: keyof typeof DIM;
  onPress: (time: number) => void;
  onPlace: (index: number, e: LayoutChangeEvent) => void;
}) {
  const reduced = useReducedMotion();
  const opacity = useSharedValue<number>(DIM[state]);
  const scale = useSharedValue(state === 'active' ? 1 : 0.94);
  useEffect(() => {
    opacity.value = withTiming(DIM[state], timings.fade);
    scale.value = withSpring(state === 'active' ? 1 : 0.94, springs.smooth);
  }, [state, opacity, scale]);
  const style = useAnimatedStyle(() => ({ opacity: opacity.value, transform: [{ scale: reduced ? 1 : scale.value }] }));

  return (
    <View onLayout={(e) => onPlace(index, e)}>
      <PressableScale
        scale={0.98}
        dim={0.7}
        accessibilityRole="button"
        accessibilityLabel={text || 'Instrumental break'}
        accessibilityState={{ selected: state === 'active' }}
        onPress={() => onPress(time)}
        style={{ paddingVertical: spacing.xs }}>
        <Animated.View style={[{ transformOrigin: 'left center' }, style]}>
          <Text variant="displaySm" style={{ color: colors.onDark }}>
            {text || '♪'}
          </Text>
        </Animated.View>
      </PressableScale>
    </View>
  );
});

function Credit({ from, note }: { from: string; note?: string }) {
  return (
    <Text variant="caption" color="onDarkSoft" style={{ marginTop: spacing.xl }}>
      {note ? `${note} · ` : ''}Lyrics from {from}
    </Text>
  );
}

function Message({ title, message, onRetry }: { title: string; message: string; onRetry?: () => void }) {
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.xl, gap: spacing.sm }}>
      <Text variant="titleMd" style={{ color: colors.onDark, textAlign: 'center' }}>
        {title}
      </Text>
      <Text variant="bodySm" color="onDarkSoft" style={{ textAlign: 'center' }}>
        {message}
      </Text>
      {onRetry ? <Button label="Try again" variant="secondary" onPress={onRetry} style={{ marginTop: spacing.xs, alignSelf: 'center' }} /> : null}
    </View>
  );
}

const BARS = ['72%', '58%', '84%', '46%', '66%', '78%', '52%'] as const;

function Loading() {
  return (
    <View accessibilityLabel="Loading lyrics" style={{ paddingHorizontal: spacing.lg, paddingTop: spacing.lg, gap: spacing.lg }}>
      {BARS.map((width) => (
        <Skeleton key={width} width={width} height={22} style={{ backgroundColor: colors.surfaceDarkElevated }} />
      ))}
    </View>
  );
}

export default LyricsSheet;
