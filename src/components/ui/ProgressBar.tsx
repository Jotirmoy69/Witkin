/**
 * ProgressBar — a seekable track. Drag or tap to seek. Built on the React Native
 * gesture responder system (PanResponder) so it behaves identically on native
 * and web. Uses state (not refs) for width, so handlers always see fresh values.
 */

import { useEffect, useRef, useState } from 'react';
import { PanResponder, View, type LayoutChangeEvent } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { RollingText } from '@/components/ui/RollingText';
import { springs } from '@/design/motion';
import { haptics } from '@/lib/haptics';
import { colors, rounded } from '@/design/tokens';

export interface ProgressBarProps {
  /** 0..1 */
  progress: number;
  /** called with a 0..1 fraction when the user seeks. */
  onSeek?: (fraction: number) => void;
  height?: number;
  showThumb?: boolean;
  color?: string;
  /** track (unfilled) colour — override on dark surfaces. */
  trackColor?: string;
  /** When set, the thumb becomes a small pill showing this label (e.g. "67%"). */
  thumbLabel?: string;
}

export function ProgressBar({ progress, onSeek, height = 4, showThumb = false, color = colors.ink, trackColor = colors.hairlineStrong, thumbLabel }: ProgressBarProps) {
  const [width, setWidth] = useState(0);
  const [dragFraction, setDragFraction] = useState<number | null>(null);

  /** Screen x of the track's left edge, taken when a touch starts. */
  const left = useRef(0);

  const fractionAt = (pageX: number) => Math.max(0, Math.min(1, (pageX - left.current) / (width || 1)));

  // Recreated each render so its closures always capture the current onSeek/width.
  const responder = PanResponder.create({
    onStartShouldSetPanResponder: () => !!onSeek,
    onMoveShouldSetPanResponder: () => !!onSeek,
    // Keep the drag even if a parent scroll view or sheet asks for it.
    onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: (e) => {
      left.current = e.nativeEvent.pageX - e.nativeEvent.locationX;
      setDragFraction(fractionAt(e.nativeEvent.pageX));
    },
    onPanResponderMove: (e) => {
      const f = fractionAt(e.nativeEvent.pageX);
      if ((f === 0 || f === 1) && f !== dragFraction) haptics.selection();
      setDragFraction(f);
    },
    onPanResponderRelease: (e) => {
      const f = fractionAt(e.nativeEvent.pageX);
      setDragFraction(null);
      onSeek?.(f);
    },
    onPanResponderTerminate: () => setDragFraction(null),
  });

  // The thumb swells while a finger is on it.
  const held = dragFraction !== null;
  const thumbScale = useSharedValue(1);
  useEffect(() => {
    thumbScale.value = withSpring(held ? 1.3 : 1, springs.release);
  }, [held, thumbScale]);
  const thumbStyle = useAnimatedStyle(() => ({ transform: [{ scale: thumbScale.value }] }));
  // Driven by the same spring as the thumb, from 1 to 1.3.
  const trackStyle = useAnimatedStyle(() => ({ transform: [{ scaleY: 1 + (thumbScale.value - 1) * 3 }] }));

  const onLayout = (e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width);
  const shown = dragFraction ?? Math.max(0, Math.min(1, progress));

  return (
    <View
      onLayout={onLayout}
      {...(onSeek ? responder.panHandlers : {})}
      hitSlop={{ top: 12, bottom: 12 }}
      style={{ justifyContent: 'center', height: Math.max(height, showThumb ? 16 : height) }}>
      <Animated.View pointerEvents="none" style={[{ height, borderRadius: rounded.pill, backgroundColor: trackColor, overflow: 'hidden' }, trackStyle]}>
        <View style={{ width: `${shown * 100}%`, height: '100%', backgroundColor: color, borderRadius: rounded.pill }} />
      </Animated.View>
      {showThumb && thumbLabel ? (
        <Animated.View
          pointerEvents="none"
          style={[thumbStyle, {
            position: 'absolute',
            left: `${shown * 100}%`,
            marginLeft: -18,
            minWidth: 36,
            paddingHorizontal: 6,
            paddingVertical: 2,
            borderRadius: rounded.pill,
            backgroundColor: colors.surfaceCard,
            borderWidth: 0.5,
            borderColor: colors.hairlineStrong,
            alignItems: 'center',
            boxShadow: '0px 1px 3px rgba(0,0,0,0.2)',
          }]}>
          <RollingText variant="caption" color="muted" style={{ fontSize: 11, lineHeight: 13, letterSpacing: 0.06 }}>
            {thumbLabel}
          </RollingText>
        </Animated.View>
      ) : showThumb ? (
        <Animated.View
          pointerEvents="none"
          style={[thumbStyle, {
            position: 'absolute',
            left: `${shown * 100}%`,
            marginLeft: -7,
            width: 14,
            height: 14,
            borderRadius: rounded.full,
            backgroundColor: color,
          }]}
        />
      ) : null}
    </View>
  );
}

export default ProgressBar;
