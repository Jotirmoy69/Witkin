/** useUpdateCheck - looks for a new release now and then, when the app is opened or brought back. */

import { useEffect } from 'react';
import { AppState } from 'react-native';

import { updatesAvailable } from '@/lib/appUpdate';
import { useUpdateStore } from '@/store/updateStore';

export function useUpdateCheck() {
  const check = useUpdateStore((s) => s.check);

  useEffect(() => {
    // A development build cannot be replaced by a release build, so don't ask.
    if (!updatesAvailable || __DEV__) return;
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
}
