/**
 * A scrolling list dissolves at its top and bottom edge, each only while there is more
 * to scroll that way.
 *
 * After "Scroll with fade effect" (Skiper 87) by Gxuri, Skiper UI: https://skiper-ui.com/v1/skiper87
 */

import { LinearGradient } from 'expo-linear-gradient';
import type { ReactNode } from 'react';
import { View, type LayoutChangeEvent, type NativeScrollEvent, type NativeSyntheticEvent, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, type SharedValue } from 'react-native-reanimated';

const HEIGHT = 32;
/** How far to scroll until an edge has faded in. */
const RAMP = 24;

export type FadeEdges = 'both' | 'top' | 'bottom';

export interface ScrollEdgesProps {
  /** What is behind the list, as hex. */
  color: string;
  edges?: FadeEdges;
  scroll: SharedValue<number>;
  /** The height of the list's box, and of all that is in it. */
  height: SharedValue<number>;
  content: SharedValue<number>;
}

/** Only the two edges, for a list that already keeps its own scroll values. */
export function ScrollEdges({ color, edges = 'both', scroll, height, content }: ScrollEdgesProps) {
  const above = useAnimatedStyle(() => {
    // A list that became shorter may not say that it moved.
    const gone = Math.min(scroll.get(), content.get() - height.get());
    return { opacity: Math.max(0, Math.min(1, gone / RAMP)) };
  });
  const below = useAnimatedStyle(() => {
    const room = height.get() > 0 ? content.get() - height.get() : 0;
    return { opacity: Math.max(0, Math.min(1, (room - Math.max(0, scroll.get())) / RAMP)) };
  });

  return (
    <>
      {edges === 'bottom' ? null : (
        <Animated.View pointerEvents="none" style={[{ position: 'absolute', top: 0, left: 0, right: 0, height: HEIGHT }, above]}>
          <LinearGradient colors={[color, `${color}00`]} style={{ flex: 1 }} />
        </Animated.View>
      )}
      {edges === 'top' ? null : (
        <Animated.View pointerEvents="none" style={[{ position: 'absolute', bottom: 0, left: 0, right: 0, height: HEIGHT }, below]}>
          <LinearGradient colors={[`${color}00`, color]} style={{ flex: 1 }} />
        </Animated.View>
      )}
    </>
  );
}

/** Goes on the list. One that has such a handler itself calls both. */
export interface ScrollFadeHandlers {
  onScroll: (event: NativeSyntheticEvent<NativeScrollEvent>) => void;
  onLayout: (event: LayoutChangeEvent) => void;
  onContentSizeChange: (width: number, height: number) => void;
  scrollEventThrottle: number;
}

export interface ScrollFadeProps {
  /** What is behind the list, as hex. Without it nothing fades. */
  color?: string;
  edges?: FadeEdges;
  style?: StyleProp<ViewStyle>;
  children: (fade: ScrollFadeHandlers) => ReactNode;
}

export function ScrollFade({ color, edges, style, children }: ScrollFadeProps) {
  const scroll = useSharedValue(0);
  const height = useSharedValue(0);
  const content = useSharedValue(0);

  return (
    // Grows and shrinks as a ScrollView does, so the list keeps its size.
    <View style={[{ flexGrow: 1, flexShrink: 1 }, style]}>
      {children({
        onScroll: (event) => scroll.set(event.nativeEvent.contentOffset.y),
        onLayout: (event) => height.set(event.nativeEvent.layout.height),
        onContentSizeChange: (_, size) => content.set(size),
        scrollEventThrottle: 16,
      })}
      {color ? <ScrollEdges color={color} edges={edges} scroll={scroll} height={height} content={content} /> : null}
    </View>
  );
}
