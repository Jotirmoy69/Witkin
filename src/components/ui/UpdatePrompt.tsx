/**
 * UpdatePrompt - checks for a new release once a day (when the app is opened or
 * brought back) and offers to install it.
 */

import { useEffect } from 'react';
import { AppState, Platform, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { Text } from '@/components/ui/Text';
import { spacing } from '@/design/tokens';
import { useUpdateStore } from '@/store/updateStore';

export function UpdatePrompt() {
  const { update, progress, check, install, dismiss } = useUpdateStore();

  useEffect(() => {
    // A development build cannot be replaced by a release build, so don't ask.
    if (Platform.OS !== 'android' || __DEV__) return;
    const checkIfDue = () => void check();
    if (useUpdateStore.persist.hasHydrated()) checkIfDue();
    const stopHydration = useUpdateStore.persist.onFinishHydration(checkIfDue);
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') checkIfDue();
    });
    return () => {
      stopHydration();
      subscription.remove();
    };
  }, [check]);

  return (
    <Dialog visible={update !== null} onClose={dismiss} title="Update available">
      <Text variant="bodySm" color="body">
        Version {update?.version} is ready. Android will ask you to confirm the install.
      </Text>
      <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: spacing.sm, marginTop: spacing.base }}>
        <Button label="Later" variant="secondary" onPress={dismiss} />
        <Button
          label={progress === null ? 'Update' : `Downloading ${Math.round(progress * 100)}%`}
          onPress={() => void install()}
        />
      </View>
    </Dialog>
  );
}
