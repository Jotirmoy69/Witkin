/**
 * DesktopSheet — what a bottom sheet becomes in the desktop app: a menu that grows
 * out of the pointer, or a dialog in the middle of the window.
 */

import { useCallback, useEffect, useState } from 'react';
import { Modal, Pressable, StyleSheet, useWindowDimensions } from 'react-native';
import Animated, { runOnJS, useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';

import type { SheetProps } from '@/components/ui/Sheet';
import { springs, timings } from '@/design/motion';
import { colors, rounded, shadows, spacing } from '@/design/tokens';
import { clamp, pointer } from '@/desktop/shell';

const MENU_WIDTH = 300;
const DIALOG_WIDTH = 480;
const EDGE = 8;

export function DesktopSheet({ visible, onClose, children, tone = 'light', place = tone === 'dark' ? 'menu' : 'dialog' }: SheetProps) {
  const window = useWindowDimensions();
  const reduced = useReducedMotion();
  const dark = tone === 'dark';
  const menu = place === 'menu';
  const width = menu ? MENU_WIDTH : DIALOG_WIDTH;
  const [mounted, setMounted] = useState(visible);
  const [from, setFrom] = useState({ x: 0, y: 0 });
  const [height, setHeight] = useState(0);
  if (visible && !mounted) {
    setMounted(true);
    setHeight(0);
    setFrom({ ...pointer });
  }

  const open = useSharedValue(0);
  const gone = useCallback(() => setMounted(false), []);
  const measured = height > 0;
  useEffect(() => {
    if (!mounted || !measured) return;
    if (visible) open.set(reduced ? withTiming(1, timings.fade) : withSpring(1, springs.smooth));
    else
      open.set(
        withTiming(0, timings.fade, (finished) => {
          'worklet';
          if (finished) runOnJS(gone)();
        }),
      );
  }, [visible, mounted, measured, open, reduced, gone]);

  const left = menu ? clamp(from.x, EDGE, window.width - width - EDGE) : (window.width - width) / 2;
  const top = menu ? clamp(from.y, EDGE, Math.max(EDGE, window.height - height - EDGE)) : Math.max(EDGE, (window.height - height) / 2);

  const scrim = useAnimatedStyle(() => ({ opacity: open.get() }));
  const panel = useAnimatedStyle(() => ({
    opacity: Math.min(1, open.get() * 1.4),
    transform: [{ scale: reduced ? 1 : 0.9 + open.get() * 0.1 }],
  }));

  if (!mounted) return null;

  return (
    <Modal visible transparent animationType="none" onRequestClose={onClose}>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: menu ? 'transparent' : colors.scrim }, scrim]}>
        <Pressable accessibilityRole="button" accessibilityLabel="Close" style={StyleSheet.absoluteFill} onPress={onClose} />
      </Animated.View>
      <Animated.View
        onLayout={(e) => setHeight(e.nativeEvent.layout.height)}
        style={[
          {
            position: 'absolute',
            left,
            top,
            width,
            maxHeight: Math.min(window.height - EDGE * 2, menu ? 560 : 720),
            paddingTop: spacing.sm,
            paddingBottom: menu ? 0 : spacing.base,
            borderRadius: menu ? rounded.md : rounded.lg,
            borderWidth: 1,
            borderColor: dark ? colors.surfaceDarkElevated : colors.hairline,
            backgroundColor: dark ? colors.canvasDeep : colors.surfaceCard,
            overflow: 'hidden',
            // Where the pointer is on the menu, so it opens from there.
            transformOrigin: menu ? [from.x - left, from.y - top, 0] : 'center',
            ...shadows.float,
          },
          panel,
        ]}>
        {children}
      </Animated.View>
    </Modal>
  );
}
