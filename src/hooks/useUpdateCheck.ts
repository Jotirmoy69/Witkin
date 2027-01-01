/** useUpdateCheck - looks for a new release now and then, when the app is opened or brought back. */

import { useEffect } from 'react';
import { AppState } from 'react-native';

import { updatesAvailable } from '@/lib/appUpdate';
import { appSettled } from '@/store/settled';
import { useUpdateStore } from '@/store/updateStore';

export function useUpdateCheck() {
  const check = useUpdateStore((s) => s.check);

  useEffect(() => {
    // A development build cannot be replaced by a release build, so don't ask.
    if (!updatesAvailable || __DEV__) return;
    let open = true;
    const checkIfDue = () => void check();
    void appSettled().then(() => {
      // Long since read; if not, coming back to the app asks again.
      if (open && useUpdateStore.persist.hasHydrated()) checkIfDue();
    });
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') checkIfDue();
    });
    return () => {
      open = false;
      subscription.remove();
    };
  }, [check]);
}
