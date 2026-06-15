/**
 * Sheet — a bottom sheet modal. Built on RN Modal so it works on iOS, Android,
 * and web. Reanimated provides the slide-up entrance; a tap on the scrim closes.
 */

import { Modal, Pressable, View } from 'react-native';
import Animated, { SlideInDown, SlideOutDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, rounded, spacing } from '@/design/tokens';

export interface SheetProps {
  visible: boolean;
  onClose: () => void;
  children: React.ReactNode;
  /** max height as a fraction of the screen (default 0.8). */
}

export function Sheet({ visible, onClose, children }: SheetProps) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: colors.scrim }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Close" style={{ flex: 1 }} onPress={onClose} />
        <Animated.View
          entering={SlideInDown.springify().damping(20)}
          exiting={SlideOutDown}
          style={{
            backgroundColor: colors.surfaceCard,
            borderTopLeftRadius: rounded.xxl,
            borderTopRightRadius: rounded.xxl,
            borderWidth: 1,
            borderColor: colors.hairline,
            paddingTop: spacing.sm,
            paddingBottom: Math.max(insets.bottom, spacing.base),
            maxHeight: '82%',
          }}>
          <View
            style={{
              alignSelf: 'center',
              width: 36,
              height: 4,
              borderRadius: rounded.pill,
              backgroundColor: colors.hairlineStrong,
              marginBottom: spacing.sm,
            }}
          />
          {children}
        </Animated.View>
      </View>
    </Modal>
  );
}

export default Sheet;
