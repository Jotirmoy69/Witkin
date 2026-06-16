/**
 * Sheet — a bottom sheet modal. Built on RN Modal so it works on iOS, Android,
 * and web. Reanimated provides the slide-up entrance; a tap on the scrim closes.
 */

import { Modal, Pressable, View } from 'react-native';
import Animated, { Easing, SlideInUp, SlideOutDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, rounded, spacing } from '@/design/tokens';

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
  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={onClose} statusBarTranslucent>
      <View style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: colors.scrim }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Close" style={{ flex: 1 }} onPress={onClose} />
        <Animated.View
          entering={SlideInUp.duration(260).easing(Easing.inOut(Easing.ease))}
          exiting={SlideOutDown.duration(220).easing(Easing.inOut(Easing.ease))}
          style={{
            backgroundColor: dark ? colors.canvasDeep : colors.surfaceCard,
            borderTopLeftRadius: rounded.xxl,
            borderTopRightRadius: rounded.xxl,
            borderWidth: 1,
            borderColor: dark ? colors.surfaceDarkElevated : colors.hairline,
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

export default Sheet;
