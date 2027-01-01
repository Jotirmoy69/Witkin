/**
 * Dialog — a popup that grows out of the Dynamic Island (create playlist, rename,
 * confirmations). It dims the screen behind it. Universal via RN Modal.
 */

import { useCallback, useEffect, useState } from 'react';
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

/** A closed dialog costs its page nothing: its animations exist only while it is on screen. */
export function Dialog(props: DialogProps) {
  const [mounted, setMounted] = useState(props.visible);
  if (props.visible && !mounted) setMounted(true);
  const gone = useCallback(() => setMounted(false), []);
  return mounted ? <OpenDialog {...props} onGone={gone} /> : null;
}

function OpenDialog({ visible, onClose, onGone, title, children }: DialogProps & { onGone: () => void }) {
  const fade = useSharedValue(0);

  useEffect(() => {
    fade.value = withTiming(visible ? 1 : 0, timings.fade);
    if (visible) return;
    const timer = setTimeout(onGone, CLOSE_MS);
    return () => clearTimeout(timer);
  }, [visible, fade, onGone]);

  const scrimStyle = useAnimatedStyle(() => ({ opacity: fade.value }));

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
