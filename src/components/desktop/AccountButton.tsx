/** Signed out: a button to sign in with Google. It waits while the browser is open. */

import { ActivityIndicator } from 'react-native';

import { PressableScale } from '@/components/ui/PressableScale';
import { Text } from '@/components/ui/Text';
import { colors, rounded, spacing } from '@/design/tokens';
import { useAccountStore } from '@/store/accountStore';

export function AccountButton() {
  const email = useAccountStore((s) => s.email);
  const busy = useAccountStore((s) => s.busy);
  const { signIn, cancelSignIn } = useAccountStore.getState();
  if (email) return null;

  return (
    <PressableScale
      scale={0.95}
      accessibilityRole="button"
      accessibilityLabel={busy ? 'Cancel signing in' : 'Sign in with Google'}
      accessibilityState={{ busy }}
      onPress={() => (busy ? cancelSignIn() : void signIn())}
      style={{ height: 34, flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingHorizontal: spacing.base, borderRadius: rounded.pill, backgroundColor: colors.ink }}>
      {busy ? <ActivityIndicator size="small" color={colors.onPrimary} /> : null}
      <Text variant="titleSm" color="onPrimary" numberOfLines={1} selectable={false}>
        {busy ? 'Cancel' : 'Sign in'}
      </Text>
    </PressableScale>
  );
}
