/**
 * Dialog — a popup that grows out of the Dynamic Island (create playlist, rename,
 * confirmations). It dims the screen behind it. Universal via RN Modal.
 */

import { useEffect, useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { DynamicIsland } from '@/components/ui/DynamicIsland';
import { OnDarkContext } from '@/components/ui/onDark';
import { Text } from '@/components/ui/Text';
import { timings } from '@/design/motion';
import { colors, spacing, themed } from '@/design/tokens';

/** Long enough for the island to shrink back to a pill and fade. */
const CLOSE_MS = 460;

export interface DialogProps {
  visible: boolean;
  onClose: () => void;
  title?: string;
  children: React.ReactNode;
}

export function Dialog({ visible, onClose, title, children }: DialogProps) {
  const [mounted, setMounted] = useState(visible);
  if (visible && !mounted) setMounted(true);

  const fade = useSharedValue(0);

  useEffect(() => {
    fade.value = withTiming(visible ? 1 : 0, timings.fade);
    if (visible) return;
    const timer = setTimeout(() => setMounted(false), CLOSE_MS);
    return () => clearTimeout(timer);
  }, [visible, fade]);

  const scrimStyle = useAnimatedStyle(() => ({ opacity: fade.value }));

  if (!mounted) return null;

  return (
    <Modal visible transparent animationType="none" onRequestClose={onClose} statusBarTranslucent>
      <Animated.View style={[StyleSheet.absoluteFill, styles.scrim, scrimStyle]}>
        <Pressable accessibilityRole="button" accessibilityLabel="Close" style={StyleSheet.absoluteFill} onPress={onClose} />
      </Animated.View>

      <DynamicIsland viewKey={visible ? 'dialog' : null}>
        {(maxWidth) => (
          <OnDarkContext.Provider value>
            <View style={[styles.panel, { width: maxWidth }]} accessibilityViewIsModal>
              {title ? <Text variant="titleMd">{title}</Text> : null}
              {children}
            </View>
          </OnDarkContext.Provider>
        )}
      </DynamicIsland>
    </Modal>
  );
}

const styles = themed(() => StyleSheet.create({
  scrim: { backgroundColor: colors.scrim },
  panel: { padding: spacing.lg, gap: spacing.base },
}));

export default Dialog;
