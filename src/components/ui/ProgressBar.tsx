/**
 * ProgressBar — a seekable track. Drag or tap to seek. Built on the React Native
 * gesture responder system (PanResponder) so it behaves identically on native
 * and web. Uses state (not refs) for width, so handlers always see fresh values.
 */

import { useState } from 'react';
import { PanResponder, View, type LayoutChangeEvent } from 'react-native';

import { Text } from '@/components/ui/Text';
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

  const fractionFromX = (x: number) => Math.max(0, Math.min(1, x / (width || 1)));

  // Recreated each render so its closures always capture the current onSeek/width.
  const responder = PanResponder.create({
    onStartShouldSetPanResponder: () => !!onSeek,
    onMoveShouldSetPanResponder: () => !!onSeek,
    onPanResponderGrant: (e) => setDragFraction(fractionFromX(e.nativeEvent.locationX)),
    onPanResponderMove: (e) => setDragFraction(fractionFromX(e.nativeEvent.locationX)),
    onPanResponderRelease: (e) => {
      const f = fractionFromX(e.nativeEvent.locationX);
      setDragFraction(null);
      onSeek?.(f);
    },
    onPanResponderTerminate: () => setDragFraction(null),
  });

  const onLayout = (e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width);
  const shown = dragFraction ?? Math.max(0, Math.min(1, progress));

  return (
    <View
      onLayout={onLayout}
      {...(onSeek ? responder.panHandlers : {})}
      hitSlop={{ top: 12, bottom: 12 }}
      style={{ justifyContent: 'center', height: Math.max(height, showThumb ? 16 : height) }}>
      <View style={{ height, borderRadius: rounded.pill, backgroundColor: trackColor, overflow: 'hidden' }}>
        <View style={{ width: `${shown * 100}%`, height: '100%', backgroundColor: color, borderRadius: rounded.pill }} />
      </View>
      {showThumb && thumbLabel ? (
        <View
          style={{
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
          }}>
          <Text variant="caption" color="muted" style={{ fontSize: 9, lineHeight: 12 }}>
            {thumbLabel}
          </Text>
        </View>
      ) : showThumb ? (
        <View
          style={{
            position: 'absolute',
            left: `${shown * 100}%`,
            marginLeft: -7,
            width: 14,
            height: 14,
            borderRadius: rounded.full,
            backgroundColor: color,
          }}
        />
      ) : null}
    </View>
  );
}

export default ProgressBar;
