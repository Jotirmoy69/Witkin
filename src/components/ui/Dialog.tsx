/**
 * Dialog — a centered modal panel (create playlist, rename, confirmations).
 * Universal via RN Modal.
 */

import { Modal, Pressable, View } from 'react-native'; 

import { Text } from '@/components/ui/Text';
import { colors, rounded, spacing } from '@/design/tokens';

export interface DialogProps {
  visible: boolean;
  onClose: () => void;
  title?: string;
  children: React.ReactNode;
}

export function Dialog({ visible, onClose, title, children }: DialogProps) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View
        style={{
          flex: 1,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: colors.scrim,
          padding: spacing.lg,
        }}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close"
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
          }}
          onPress={onClose}
        />

        <View
          style={{
            width: '100%',
            maxWidth: 420,
            backgroundColor: colors.surfaceCard,
            borderRadius: rounded.xl,
            borderWidth: 1,
            borderColor: colors.hairline,
            padding: spacing.lg,
            gap: spacing.base,
          }}
        >
          {title ? <Text variant="titleMd">{title}</Text> : null}
          {children}
        </View>
      </View>
    </Modal>
  );
}

export default Dialog;
 