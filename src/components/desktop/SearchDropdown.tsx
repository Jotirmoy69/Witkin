/** SearchDropdown — opens under the search box while you type: words to search for, then songs. */

import { useEffect, useRef } from 'react';
import { ScrollView, View } from 'react-native';
import Animated, { FadeOut, withSpring, withTiming } from 'react-native-reanimated';

import { SongHit, WordsHit } from '@/components/desktop/SearchHit';
import { Skeleton } from '@/components/ui/Skeleton';
import { Text } from '@/components/ui/Text';
import { eased, springs, timings } from '@/design/motion';
import { colors, rounded, shadows, spacing } from '@/design/tokens';
import { isDesktop } from '@/desktop/bridge';
import type { Song } from '@/types';

export type Hit = { kind: 'words'; words: string; past?: boolean } | { kind: 'song'; song: Song };

const MAX_HEIGHT = 420;

/** Unrolls from the box above it. */
function unroll() {
  'worklet';
  return {
    initialValues: { opacity: 0, transform: [{ translateY: -8 }, { scaleY: 0.96 }] },
    animations: {
      opacity: withTiming(1, timings.press),
      transform: [{ translateY: withSpring(0, springs.smooth) }, { scaleY: withSpring(1, springs.smooth) }],
    },
  };
}

/** The same for the Windows app. */
const UNROLL = eased((p) => ({ opacity: p, transform: [{ translateY: 8 * (p - 1) }, { scaleY: 0.96 + 0.04 * p }] })).duration(200);

export interface SearchDropdownProps {
  hits: Hit[];
  typed: string;
  /** The row the arrow keys are on, or -1. */
  picked: number;
  /** Said when there are no songs. */
  note: string | null;
  loading: boolean;
  onPick: (hit: Hit) => void;
}

export function SearchDropdown({ hits, typed, picked, note, loading, onPick }: SearchDropdownProps) {
  const list = useRef<ScrollView>(null);
  const places = useRef<{ y: number; height: number }[]>([]);
  const view = useRef({ top: 0, height: 0 });

  // The arrow keys bring their row into view.
  useEffect(() => {
    const place = places.current[picked];
    if (!place) return;
    const { top, height } = view.current;
    if (place.y < top) list.current?.scrollTo({ y: place.y - spacing.xs, animated: true });
    else if (place.y + place.height > top + height) list.current?.scrollTo({ y: place.y + place.height - height + spacing.xs, animated: true });
  }, [picked]);

  return (
    <Animated.View
      accessibilityLabel="Search suggestions"
      entering={isDesktop ? UNROLL : unroll}
      exiting={FadeOut.duration(120)}
      style={{ position: 'absolute', top: 48, left: 0, right: 0, borderRadius: rounded.lg, overflow: 'hidden', transformOrigin: 'top', backgroundColor: colors.surfaceCard, ...shadows.float }}>
      <ScrollView
        ref={list}
        keyboardShouldPersistTaps="handled"
        scrollEventThrottle={32}
        onLayout={(e) => {
          view.current.height = e.nativeEvent.layout.height;
        }}
        onScroll={(e) => {
          view.current.top = e.nativeEvent.contentOffset.y;
        }}
        style={{ maxHeight: MAX_HEIGHT }}
        contentContainerStyle={{ padding: spacing.xs }}>
        {typed === '' ? (
          <Text variant="titleSm" style={{ padding: spacing.xs }}>
            Recent searches
          </Text>
        ) : null}
        {hits.map((hit, index) => (
          <View
            key={hit.kind === 'song' ? `song:${hit.song.id}` : `words:${hit.words}`}
            onLayout={(e) => {
              places.current[index] = e.nativeEvent.layout;
            }}>
            {hit.kind === 'song' ? (
              <SongHit song={hit.song} picked={index === picked} onPress={() => onPick(hit)} />
            ) : (
              <WordsHit words={hit.words} typed={typed} past={hit.past} picked={index === picked} onPress={() => onPick(hit)} />
            )}
          </View>
        ))}
        {loading ? [0, 1, 2, 3].map((n) => <Waiting key={n} />) : null}
        {note ? (
          <Text variant="bodySm" color="body" style={{ padding: spacing.sm }}>
            {note}
          </Text>
        ) : null}
      </ScrollView>
    </Animated.View>
  );
}

function Waiting() {
  return (
    <View accessibilityLabel="Loading" style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.xs }}>
      <Skeleton width={44} height={44} />
      <View style={{ flex: 1, gap: spacing.xs }}>
        <Skeleton width="60%" height={13} />
        <Skeleton width="38%" height={11} />
      </View>
    </View>
  );
}
