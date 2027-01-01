/**
 * IslandHost - what the Dynamic Island shows: toasts, and the offer to install a
 * new release. A toast covers the offer for as long as it lasts.
 */

import { AlertCircle, CheckCircle2, X } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';

import { DynamicIsland } from '@/components/ui/DynamicIsland';
import { Text } from '@/components/ui/Text';
import { UpdateNotice } from '@/components/ui/UpdateNotice';
import { colors, spacing } from '@/design/tokens';
import { useToastStore } from '@/store/toastStore';
import { useUpdateStore } from '@/store/updateStore';

const ICON = 18;
/** Everything in a toast except its message. */
const TOAST_CHROME = spacing.base * 2 + spacing.sm * 2 + ICON * 2;

export function IslandHost() {
  const message = useToastStore((s) => s.message);
  const tone = useToastStore((s) => s.tone);
  const dismiss = useToastStore((s) => s.dismiss);
  const hasUpdate = useUpdateStore((s) => s.update !== null);

  const viewKey = message ? `toast:${tone}:${message}` : hasUpdate ? 'update' : null;

  return (
    <DynamicIsland viewKey={viewKey}>
      {(maxWidth) =>
        message ? (
          <View
            style={styles.toast}
            accessibilityRole="alert"
            accessibilityLiveRegion="polite">
            {tone === 'error' ? (
              <AlertCircle size={ICON} color={colors.semanticError} />
            ) : (
              <CheckCircle2 size={ICON} color={colors.onDark} />
            )}
            <Text variant="bodySm" color="onDark" style={{ maxWidth: maxWidth - TOAST_CHROME }}>
              {message}
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Dismiss message"
              onPress={dismiss}
              hitSlop={12}>
              <X size={ICON} color={colors.onDarkSoft} />
            </Pressable>
          </View>
        ) : (
          <UpdateNotice width={maxWidth} />
        )
      }
    </DynamicIsland>
  );
}

const styles = StyleSheet.create({
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.base,
    paddingVertical: spacing.sm,
  },
});
