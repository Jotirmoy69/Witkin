/**
 * IslandMini - a download tucked into the Dynamic Island: a mark on the left, a
 * count on the right, and the middle left clear as on an iPhone.
 */

import { ArrowDownCircle, CheckCircle2 } from 'lucide-react-native';
import { useEffect, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';

import { Text } from '@/components/ui/Text';
import { colors } from '@/design/tokens';
import { isDesktop } from '@/desktop/bridge';
import { useIslandTop } from '@/hooks/useIslandTop';
import { COMPACT, WINDOW_ISLAND } from '@/lib/islandPlace';
import { useDownloadStore } from '@/store/downloadStore';
import { useUpdateStore } from '@/store/updateStore';

const MARK = 22;
const STROKE = 3;
const RADIUS = (MARK - STROKE) / 2;
const AROUND = 2 * Math.PI * RADIUS;

function Ring({ progress }: { progress: number }) {
  return (
    <Svg width={MARK} height={MARK}>
      <Circle cx={MARK / 2} cy={MARK / 2} r={RADIUS} stroke="rgba(255, 255, 255, 0.22)" strokeWidth={STROKE} fill="none" />
      <Circle
        cx={MARK / 2}
        cy={MARK / 2}
        r={RADIUS}
        stroke={colors.onDark}
        strokeWidth={STROKE}
        strokeLinecap="round"
        strokeDasharray={`${AROUND} ${AROUND}`}
        strokeDashoffset={AROUND * (1 - Math.min(1, progress))}
        fill="none"
        // Starts at twelve o'clock.
        transform={`rotate(-90 ${MARK / 2} ${MARK / 2})`}
      />
    </Svg>
  );
}

/** A turning arc, for a wait with no telling how long is left. */
function Spinner() {
  const turn = useSharedValue(0);
  useEffect(() => {
    turn.set(withRepeat(withTiming(360, { duration: 900, easing: Easing.linear }), -1));
  }, [turn]);
  const spin = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.get()}deg` }] }));

  return (
    <Animated.View style={spin}>
      <Ring progress={0.28} />
    </Animated.View>
  );
}

/** Round the camera, and in the Windows app, it is an island's full width, to leave the middle clear; elsewhere as wide as it needs, but not narrow. */
function Mini({ label, children }: { label?: string; children?: ReactNode }) {
  const roundCamera = useIslandTop() !== null;

  return (
    <View style={[styles.mini, isDesktop ? styles.window : roundCamera ? styles.wide : styles.hung]} accessibilityLabel={label} accessibilityLiveRegion="polite">
      {children}
    </View>
  );
}

function Count({ children }: { children: string }) {
  return (
    <Text variant="bodySm" color="onDark" style={styles.count}>
      {children}
    </Text>
  );
}

export function UpdateMini() {
  const progress = useUpdateStore((s) => s.progress) ?? 0;
  const percent = `${Math.round(progress * 100)}%`;

  return (
    <Mini label={`Downloading the update, ${percent}`}>
      <ArrowDownCircle size={MARK} color={colors.onDark} />
      <Count>{percent}</Count>
    </Mini>
  );
}

export function SongsMini() {
  const run = useDownloadStore((s) => s.run);
  const active = useDownloadStore((s) => s.active);
  if (!run) return <Mini />;

  const total = run.ids.length;
  const done = run.ids.filter((id) => run.ended[id]).length;
  const over = run.ids.every((id) => id in run.ended);
  // Finished songs count whole; the ones on their way count for what has arrived.
  const arrived = run.ids.reduce((sum, id) => sum + (id in run.ended ? 1 : (active[id]?.bytesWritten ?? 0)), 0);

  return (
    <Mini label={`${done} of ${total} songs downloaded`}>
      {over && done === total ? <CheckCircle2 size={MARK} color={colors.onDark} /> : <Ring progress={arrived / total} />}
      <Count>{`${done}/${total}`}</Count>
    </Mini>
  );
}

export function BusyMini({ label, progress }: { label: string; progress: number | null }) {
  return (
    <Mini label={label}>
      {progress === null ? <Spinner /> : <Ring progress={progress} />}
      <Count>{label}</Count>
    </Mini>
  );
}

const styles = StyleSheet.create({
  mini: {
    height: COMPACT.height,
    paddingHorizontal: 11,
    gap: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  wide: { width: COMPACT.width },
  hung: { minWidth: 160 },
  window: { width: WINDOW_ISLAND.compact, paddingHorizontal: 13 },
  count: { fontVariant: ['tabular-nums'] },
});
