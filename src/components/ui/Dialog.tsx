/**
 * Dialog — a centered modal panel (create playlist, rename, confirmations).
 * Universal via RN Modal.
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { squircle } from '@/components/ui/Squircle';
import { Text } from '@/components/ui/Text';
import { springs, timings } from '@/design/motion';
import { colors, rounded, spacing } from '@/design/tokens';

export interface DialogProps {
  visible: boolean;
  onClose: () => void;
  title?: string;
  children: React.ReactNode;
  /** Sits near the top, so the keyboard never covers its buttons. */
  hasInput?: boolean;
}

export function Dialog({ visible, onClose, title, children, hasInput }: DialogProps) {
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const [mounted, setMounted] = useState(visible);
  if (visible && !mounted) setMounted(true);

  const fade = useSharedValue(0);
  const scale = useSharedValue(1);
  const unmount = useCallback(() => setMounted(false), []);

  // Callers often clear their data as they close; keep showing the last content while it fades.
  const last = useRef({ title, children });
  if (visible) last.current = { title, children };

  useEffect(() => {
    if (visible) {
      if (!reduced) {
        if (fade.value === 0) scale.value = 0.92;
        scale.value = withSpring(1, springs.smooth);
      }
      fade.value = withTiming(1, timings.fade);
      return;
    }
    if (!reduced) scale.value = withTiming(0.96, timings.exit);
    fade.value = withTiming(0, timings.fade, (finished) => {
      if (finished) runOnJS(unmount)();
    });
  }, [visible, fade, scale, reduced, unmount]);

  const scrimStyle = useAnimatedStyle(() => ({ opacity: fade.value }));
  const panelStyle = useAnimatedStyle(() => ({ opacity: fade.value, transform: [{ scale: scale.value }] }));

  if (!mounted) return null;
  const shown = visible ? { title, children } : last.current;

  const panel = squircle({
              width: '100%',
              maxWidth: 420,
              backgroundColor: colors.surfaceCard,
              borderRadius: rounded.xl,
              borderWidth: 1,
              borderColor: colors.hairline,
              padding: spacing.lg,
              gap: spacing.base,
            });

  return (
    <Modal visible transparent animationType="none" onRequestClose={onClose} statusBarTranslucent>
      <View
        style={{
          flex: 1,
          alignItems: 'center',
          justifyContent: hasInput ? 'flex-start' : 'center',
          padding: spacing.lg,
          ...(hasInput ? { paddingTop: insets.top + spacing.base } : null),
        }}>
        <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: colors.scrim }, scrimStyle]}>
          <Pressable accessibilityRole="button" accessibilityLabel="Close" style={StyleSheet.absoluteFill} onPress={onClose} />
        </Animated.View>

        <Animated.View
          style={[
            panelStyle,
            panel.style,
          ]}>
          {panel.fill}
          {shown.title ? <Text variant="titleMd">{shown.title}</Text> : null}
          {shown.children}
        </Animated.View>
      </View>
    </Modal>
  );
}

export default Dialog;
 