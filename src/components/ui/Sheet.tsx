/**
 * Sheet — a bottom sheet modal with ease-in-out slide from the bottom.
 * Keeps the modal mounted until the exit animation finishes so dismiss feels smooth.
 */

import { useCallback, useEffect, useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, rounded, spacing } from '@/design/tokens';

const ENTER_MS = 320;
const EXIT_MS = 280;
const EASE = Easing.inOut(Easing.ease);

export interface SheetProps {
  visible: boolean;
  onClose: () => void;
  children: React.ReactNode;
  /** 'light' (default) is a cream sheet; 'dark' is the charcoal context menu. */
  tone?: 'light' | 'dark';
}

export function Sheet({ visible, onClose, children, tone = 'light' }: SheetProps) {
  const insets = useSafeAreaInsets();
  const dark = tone === 'dark';
  const [hasClosed, setHasClosed] = useState(!visible);
  const mounted = visible || !hasClosed;

  const scrimOpacity = useSharedValue(0);
  const translateY = useSharedValue(400);

  const finishClose = useCallback(() => {
    setHasClosed(true);
  }, []);

  useEffect(() => {
    if (visible) {

      scrimOpacity.value = withTiming(1, { duration: ENTER_MS, easing: EASE });
      translateY.value = withTiming(0, { duration: ENTER_MS, easing: EASE });
      return;
    }

    if (!mounted) return;

    scrimOpacity.value = withTiming(0, { duration: EXIT_MS, easing: EASE });
    translateY.value = withTiming(400, { duration: EXIT_MS, easing: EASE }, (finished) => {
      if (finished) runOnJS(finishClose)();
    });
  }, [visible, mounted, scrimOpacity, translateY, finishClose]);

  const scrimStyle = useAnimatedStyle(() => ({
    opacity: scrimOpacity.value,
  }));

  const sheetStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }],
  }));

  if (!mounted) return null;

  return (
    <Modal visible={mounted} transparent animationType="none" onRequestClose={onClose} statusBarTranslucent>
      <View style={styles.root}>
        <Animated.View style={[StyleSheet.absoluteFill, styles.scrim, scrimStyle]}>
          <Pressable accessibilityRole="button" accessibilityLabel="Close" style={StyleSheet.absoluteFill} onPress={onClose} />
        </Animated.View>

        <Animated.View
          style={[
            sheetStyle,
            {
              backgroundColor: dark ? colors.canvasDeep : colors.surfaceCard,
              borderTopLeftRadius: rounded.xxl,
              borderTopRightRadius: rounded.xxl,
              borderWidth: 1,
              borderColor: dark ? colors.surfaceDarkElevated : colors.hairline,
              paddingTop: spacing.sm,
              paddingBottom: Math.max(insets.bottom, spacing.base),
              maxHeight: '82%',
            },
          ]}>
          <View
            style={{
              alignSelf: 'center',
              width: 36,
              height: 4,
              borderRadius: rounded.pill,
              backgroundColor: dark ? 'rgba(255,255,255,0.22)' : colors.hairlineStrong,
              marginBottom: spacing.sm,
            }}
          />
          {children}
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  scrim: {
    backgroundColor: colors.scrim,
  },
});

export default Sheet;
