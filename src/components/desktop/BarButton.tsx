/** An icon button for the bars: lights up under the pointer and, after a moment, says its name. */

import type { LucideIcon } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import Animated, { FadeIn, useAnimatedStyle } from 'react-native-reanimated';

import { touch, useHover } from '@/components/desktop/useHover';
import { useNudge } from '@/components/desktop/useNudge';
import { PressableScale } from '@/components/ui/PressableScale';
import { Text } from '@/components/ui/Text';
import { colors, rounded, shadows, spacing } from '@/design/tokens';
import type { NudgeId } from '@/store/nudgeStore';

const TIP_AFTER_MS = 450;
const TIP_ROOM = 120;

export interface BarButtonProps {
  label: string;
  onPress: () => void;
  /** A function draws the whole button itself, and hears when it is touched or pointed at. */
  children: React.ReactNode | ((lively: boolean) => React.ReactNode);
  size?: number;
  /** On, for a button that switches something: a dot sits under it. */
  active?: boolean;
  disabled?: boolean;
  /** The one that stands out, such as Play. */
  solid?: boolean;
  tip?: 'above' | 'below';
  /** Keeps the name inside the window for a button near its right edge. */
  tipEnd?: boolean;
  /** Speaks up with this icon when it is never used. */
  nudge?: { id: NudgeId; icon: LucideIcon };
}

export function BarButton({ label, onPress, children, size = 34, active, disabled, solid, tip = 'above', tipEnd, nudge }: BarButtonProps) {
  const { hover, over, handlers } = useHover();
  const [named, setNamed] = useState(false);
  const [held, setHeld] = useState(false);
  const own = typeof children === 'function';
  const { ref, press } = useNudge(disabled ? undefined : nudge?.id, nudge?.icon, onPress);
  if (!over && named) setNamed(false);

  useEffect(() => {
    if (!over) return;
    const timer = setTimeout(() => setNamed(true), TIP_AFTER_MS);
    return () => clearTimeout(timer);
  }, [over]);

  const grow = useAnimatedStyle(() => ({ transform: [{ scale: own ? 1 : 1 + hover.get() * 0.05 }] }));
  const light = useAnimatedStyle(() => ({ opacity: solid || own ? 0 : hover.get() }));

  return (
    <View ref={ref} collapsable={false} {...handlers} style={{ width: size, height: size }}>
      <Animated.View style={[{ flex: 1, opacity: disabled ? 0.35 : 1 }, grow]}>
        <PressableScale
          scale={own ? 1 : 0.88}
          dim={own ? 1 : 0.8}
          onPressIn={() => setHeld(true)}
          onPressOut={() => setHeld(false)}
          accessibilityRole="button"
          accessibilityLabel={label}
          accessibilityState={{ disabled, selected: active }}
          disabled={disabled}
          // Fingers are wider than a mouse's point.
          hitSlop={touch ? 5 : undefined}
          onPress={() => {
            setNamed(false);
            press();
          }}
          style={{ flex: 1, borderRadius: rounded.full, alignItems: 'center', justifyContent: 'center', backgroundColor: solid ? colors.ink : 'transparent' }}>
          <Animated.View pointerEvents="none" style={[{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, borderRadius: rounded.full, backgroundColor: colors.accentFaint }, light]} />
          {own ? children((over || held) && !disabled) : children}
          {active ? <View style={{ position: 'absolute', bottom: 1, width: 4, height: 4, borderRadius: rounded.full, backgroundColor: colors.ink }} /> : null}
        </PressableScale>
      </Animated.View>
      {named ? (
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            zIndex: 1,
            left: -TIP_ROOM,
            right: tipEnd ? 0 : -TIP_ROOM,
            alignItems: tipEnd ? 'flex-end' : 'center',
            ...(tip === 'above' ? { bottom: size + spacing.xs } : { top: size + spacing.xs }),
          }}>
          <Animated.View
            entering={FadeIn.duration(120)}
            style={{ backgroundColor: colors.canvasDeep, borderRadius: rounded.sm, paddingHorizontal: 10, paddingVertical: 6, ...shadows.card }}>
            <Text variant="caption" color="onDark" numberOfLines={1}>
              {label}
            </Text>
          </Animated.View>
        </View>
      ) : null}
    </View>
  );
}
