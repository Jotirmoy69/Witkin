/**
 * Sheet — a bottom sheet modal that springs up, follows the finger on its
 * grabber, and is thrown away by a flick. Stays mounted until the exit
 * animation finishes, and can be caught mid-flight.
 */

import { useCallback, useEffect, useState } from 'react';
import { Keyboard, Modal, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, {
  cancelAnimation,
  runOnJS,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { DesktopSheet } from '@/components/desktop/DesktopSheet';
import { squircle } from '@/components/ui/Squircle';
import { project, rubberband, springs, timings } from '@/design/motion';
import { colors, rounded, spacing, themed } from '@/design/tokens';
import { isDesktop } from '@/desktop/bridge';
import { useWindowInsets } from '@/hooks/useResponsive';

export interface SheetProps {
  visible: boolean;
  onClose: () => void;
  children: React.ReactNode;
  /** 'light' (default) is a cream sheet; 'dark' is the charcoal context menu. */
  tone?: 'light' | 'dark';
  /** In the desktop app: a menu at the pointer (dark sheets) or a dialog (light ones). */
  place?: 'menu' | 'dialog';
}

export function Sheet(props: SheetProps) {
  return isDesktop ? <DesktopSheet {...props} /> : <PhoneSheet {...props} />;
}

/** A closed sheet costs its page nothing: the gesture and animations exist only while it is on screen. */
function PhoneSheet(props: SheetProps) {
  const [mounted, setMounted] = useState(props.visible);
  if (props.visible && !mounted) setMounted(true);
  const gone = useCallback(() => setMounted(false), []);
  return mounted ? <BottomSheet {...props} onGone={gone} /> : null;
}

function BottomSheet({ visible, onClose, onGone, children, tone = 'light' }: SheetProps & { onGone: () => void }) {
  const insets = useWindowInsets();
  const { height: windowHeight } = useWindowDimensions();
  const reduced = useReducedMotion();
  const dark = tone === 'dark';

  // Lift the sheet by however much the keyboard covers it (nothing, if Android already resized).
  const [rootHeight, setRootHeight] = useState(0);
  const [keyboardTop, setKeyboardTop] = useState<number>();
  useEffect(() => {
    const shown = Keyboard.addListener('keyboardDidShow', (e) => setKeyboardTop(e.endCoordinates.screenY));
    const hidden = Keyboard.addListener('keyboardDidHide', () => setKeyboardTop(undefined));
    return () => {
      shown.remove();
      hidden.remove();
    };
  }, []);
  const covered = keyboardTop === undefined ? 0 : Math.max(0, rootHeight - keyboardTop);

  const height = useSharedValue(0); // 0 until the panel has been measured
  const translateY = useSharedValue(windowHeight);
  const fade = useSharedValue(0);
  const dragStart = useSharedValue(0);
  const releaseVelocity = useSharedValue(0);

  const enter = useCallback(() => {
    fade.value = withTiming(1, timings.fade);
    translateY.value = reduced ? 0 : withSpring(0, springs.smooth);
  }, [fade, translateY, reduced]);

  useEffect(() => {
    if (visible) {
      // A first open waits for onLayout; this catches a reopen mid-close.
      if (height.value > 0) enter();
      return;
    }

    const done = (finished?: boolean) => {
      'worklet';
      if (finished) runOnJS(onGone)();
    };
    fade.value = withTiming(0, timings.fade, reduced ? done : undefined);
    if (reduced) return;
    const target = height.value || windowHeight;
    translateY.value =
      releaseVelocity.value > 0
        ? withSpring(target, { ...springs.smooth, velocity: releaseVelocity.value, overshootClamping: true }, done)
        : withTiming(target, timings.exit, done);
    releaseVelocity.value = 0;
  }, [visible, enter, onGone, fade, translateY, height, releaseVelocity, reduced, windowHeight]);

  const pan = Gesture.Pan()
    .onStart(() => {
      cancelAnimation(translateY);
      dragStart.value = translateY.value;
    })
    .onUpdate((e) => {
      const y = dragStart.value + e.translationY;
      translateY.value = y < 0 ? rubberband(y, height.value) : y;
    })
    .onEnd((e) => {
      if (translateY.value + project(e.velocityY) > height.value / 2) {
        releaseVelocity.value = Math.max(e.velocityY, 1);
        runOnJS(onClose)();
      } else {
        translateY.value = withSpring(0, { ...springs.sheet, velocity: e.velocityY });
      }
    });

  // The scrim follows the sheet, so it lightens as the sheet is dragged down.
  const scrimStyle = useAnimatedStyle(() => ({
    opacity: fade.value * (height.value > 0 ? 1 - Math.max(0, Math.min(1, translateY.value / height.value)) * 0.6 : 1),
  }));

  const sheetStyle = useAnimatedStyle(() => ({
    opacity: reduced ? fade.value : 1,
    transform: [{ translateY: translateY.value }],
  }));

  const panel = squircle({
              backgroundColor: dark ? colors.canvasDeep : colors.surfaceCard,
              borderTopLeftRadius: rounded.xxl,
              borderTopRightRadius: rounded.xxl,
              borderWidth: 1,
              borderColor: dark ? colors.surfaceDarkElevated : colors.hairline,
              paddingBottom: Math.max(insets.bottom, spacing.base),
              maxHeight: '82%',
              // On a tablet it would be a very long way across.
              width: '100%',
              maxWidth: 560,
              alignSelf: 'center',
            });

  return (
    <Modal visible transparent animationType="none" onRequestClose={onClose} statusBarTranslucent>
      <GestureHandlerRootView
        style={[styles.root, { paddingBottom: covered }]}
        onLayout={(e) => setRootHeight(e.nativeEvent.layout.height)}>
        <Animated.View style={[StyleSheet.absoluteFill, styles.scrim, scrimStyle]}>
          <Pressable accessibilityRole="button" accessibilityLabel="Close" style={StyleSheet.absoluteFill} onPress={onClose} />
        </Animated.View>

        <Animated.View
          onLayout={(e) => {
            const first = height.value === 0;
            height.value = e.nativeEvent.layout.height;
            if (first && visible) {
              if (!reduced) translateY.value = e.nativeEvent.layout.height;
              enter();
            }
          }}
          style={[
            sheetStyle,
            panel.style,
          ]}>
          {panel.fill}
          <GestureDetector gesture={pan}>
            <View style={styles.grabArea}>
              <View style={[styles.grabber, { backgroundColor: dark ? 'rgba(255,255,255,0.22)' : colors.hairlineStrong }]} />
            </View>
          </GestureDetector>
          {children}
        </Animated.View>
      </GestureHandlerRootView>
    </Modal>
  );
}

const styles = themed(() => StyleSheet.create({
  root: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  scrim: {
    backgroundColor: colors.scrim,
  },
  grabArea: {
    alignItems: 'center',
    paddingTop: spacing.sm,
    paddingBottom: spacing.base,
    marginBottom: -spacing.xs,
  },
  grabber: {
    width: 36,
    height: 4,
    borderRadius: rounded.pill,
  },
}));

export default Sheet;
