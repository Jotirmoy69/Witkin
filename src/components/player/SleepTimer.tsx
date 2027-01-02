/**
 * Sleep timer UI: the panel of choices (shown inside a dark sheet) and the
 * Now Playing button that opens it and shows the time left.
 */

import { useEffect, useState } from 'react';
import { Platform, View } from 'react-native';
import { ChevronLeft, Moon } from 'lucide-react-native';
import Animated, { FadeIn, FadeInRight } from 'react-native-reanimated';

import { formatDuration } from '@/api/youtube';
import { useNudge } from '@/components/desktop/useNudge';
import { Button } from '@/components/ui/Button';
import { PressableScale } from '@/components/ui/PressableScale';
import { Sheet } from '@/components/ui/Sheet';
import { RollingText } from '@/components/ui/RollingText';
import { Text } from '@/components/ui/Text';
import { isDesktop } from '@/desktop/bridge';
import { colors, rounded, spacing } from '@/design/tokens';
import { useSleepStore } from '@/store/sleepStore';

/** The web player has no sleep timer. */
export const sleepTimerAvailable = Platform.OS !== 'web' || isDesktop;

const MINUTES = [5, 15, 30, 45, 60];
const SONGS = [1, 2, 3, 5];

/** "12:04", "Ends after this song", "3 songs left", or null when off. */
export function useSleepLabel(live = true): string | null {
  const endsAt = useSleepStore((s) => s.endsAt);
  const songs = useSleepStore((s) => s.songs);
  const [now, setNow] = useState(Date.now);

  useEffect(() => {
    if (!endsAt || !live) return;
    const tick = () => setNow(Date.now());
    tick();
    const timer = setInterval(tick, 500);
    return () => clearInterval(timer);
  }, [endsAt, live]);

  if (endsAt) {
    const left = Math.ceil((endsAt - now) / 1000);
    return left > 0 ? formatDuration(left) : null;
  }
  if (songs === null) return null;
  return songs === 1 ? 'Ends after this song' : `${songs} songs left`;
}

export function SleepTimerPanel({ onBack, onDone }: { onBack?: () => void; onDone: () => void }) {
  const picked = useSleepStore((s) => s.picked);
  const startMinutes = useSleepStore((s) => s.startMinutes);
  const startSongs = useSleepStore((s) => s.startSongs);
  const cancel = useSleepStore((s) => s.cancel);
  const label = useSleepLabel();

  const chip = (key: string, text: string, spoken: string, onPress: () => void) => {
    const on = label !== null && picked === key;
    return (
      <PressableScale
        key={key}
        accessibilityRole="button"
        accessibilityLabel={spoken}
        accessibilityState={{ selected: on }}
        onPress={() => {
          onPress();
          onDone();
        }}
        style={[styles.chip, { backgroundColor: on ? colors.onDark : colors.surfaceDarkElevated }]}>
        <Text variant="titleSm" color={on ? 'surfaceDark' : 'onDark'}>
          {text}
        </Text>
      </PressableScale>
    );
  };

  return (
    <Animated.View entering={FadeInRight.duration(220)} style={{ paddingHorizontal: spacing.base, gap: spacing.base }}>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        {onBack ? (
          <PressableScale
            accessibilityRole="button"
            accessibilityLabel="Back"
            hitSlop={10}
            onPress={onBack}
            style={[styles.round, { backgroundColor: colors.surfaceDarkElevated }]}>
            <ChevronLeft size={20} color={colors.onDark} />
          </PressableScale>
        ) : (
          <View style={styles.round} />
        )}
        <Text variant="titleMd" color="onDark" style={{ flex: 1, textAlign: 'center' }}>
          Sleep timer
        </Text>
        <View style={styles.round} />
      </View>

      {label ? (
        <Animated.View entering={FadeIn.duration(200)} style={{ alignItems: 'center', paddingVertical: spacing.xs }}>
          <RollingText variant="displayMd" color="onDark" align="center">
            {label}
          </RollingText>
        </Animated.View>
      ) : null}

      <View style={{ gap: spacing.xs }}>
        <Text variant="captionUpper" color="muted">
          Stop after
        </Text>
        <View style={styles.wrap}>
          {MINUTES.map((m) => chip(`m${m}`, `${m} min`, `Stop after ${m} minutes`, () => startMinutes(m)))}
        </View>
      </View>

      <View style={{ gap: spacing.xs }}>
        <Text variant="captionUpper" color="muted">
          Or at the end of
        </Text>
        <View style={styles.wrap}>
          {SONGS.map((n) => {
            const text = n === 1 ? 'This song' : `${n} songs`;
            return chip(`s${n}`, text, `Stop at the end of ${text.toLowerCase()}`, () => startSongs(n));
          })}
        </View>
      </View>

      {label ? (
        <Button
          label="Turn off timer"
          variant="secondary"
          fullWidth
          onPress={() => {
            cancel();
            onDone();
          }}
        />
      ) : null}
    </Animated.View>
  );
}

export function SleepTimerButton() {
  const [open, setOpen] = useState(false);
  const label = useSleepLabel();
  const songs = useSleepStore((s) => s.songs);
  const { ref, press } = useNudge(sleepTimerAvailable ? 'sleep' : undefined, Moon, () => setOpen(true));

  if (!sleepTimerAvailable) return null;
  const short = label && songs !== null ? `${songs} ${songs === 1 ? 'song' : 'songs'}` : label;

  return (
    <>
      <View ref={ref} collapsable={false}>
        <PressableScale
          scale={0.86}
          dim={0.7}
          accessibilityRole="button"
          accessibilityLabel={label ? `Sleep timer, ${label}` : 'Sleep timer'}
          hitSlop={10}
          onPress={press}
          style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xxs }}>
          <Moon size={22} color={colors.ink} fill={label ? colors.ink : 'transparent'} />
          {short ? (
            // The button already says it.
            <View aria-hidden>
              <RollingText variant="caption" color="ink">
                {short}
              </RollingText>
            </View>
          ) : null}
        </PressableScale>
      </View>
      <Sheet visible={open} onClose={() => setOpen(false)} tone="dark">
        <SleepTimerPanel onDone={() => setOpen(false)} />
      </Sheet>
    </>
  );
}

const styles = {
  round: { width: 32, height: 32, borderRadius: rounded.full, alignItems: 'center', justifyContent: 'center' } as const,
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs } as const,
  chip: { paddingHorizontal: spacing.base, paddingVertical: spacing.sm, borderRadius: rounded.pill } as const,
};
