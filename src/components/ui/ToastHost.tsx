import { AlertCircle, CheckCircle2, X } from 'lucide-react-native';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, rounded, shadows, spacing, typography } from '@/design/tokens';
import { useToastStore } from '@/store/toastStore';

export function ToastHost() {
  const message = useToastStore((s) => s.message);
  const tone = useToastStore((s) => s.tone);
  const dismiss = useToastStore((s) => s.dismiss);
  const insets = useSafeAreaInsets();

  if (!message) return null;

  return (
    <View style={[styles.wrap, { top: insets.top + spacing.base }]} pointerEvents="box-none">
      <View style={[styles.toast, tone === 'error' && styles.error]} accessibilityRole="alert">
        {tone === 'error' ? (
          <AlertCircle size={18} color={colors.semanticError} />
        ) : (
          <CheckCircle2 size={18} color={colors.ink} />
        )}
        <Text style={styles.message}>{message}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="Dismiss message" onPress={dismiss} hitSlop={10}>
          <X size={18} color={colors.body} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', right: spacing.base, left: spacing.base, zIndex: 100 },
  toast: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.sm,
    borderRadius: rounded.md, backgroundColor: colors.surfaceCard, borderWidth: 1,
    borderColor: colors.hairlineStrong, ...shadows.float,
  },
  error: { borderColor: colors.semanticError },
  message: { flex: 1, color: colors.ink, ...typography.bodySm },
});