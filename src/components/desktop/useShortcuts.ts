/** Android's back button closes the full-size lyrics first. The Windows app's keys are in the `.web` file. */

import { useEffect } from 'react';
import { BackHandler } from 'react-native';

import { useShellStore } from '@/store/shellStore';

export function useShortcuts() {
  const covered = useShellStore((s) => s.bigLyrics);

  // Added when it opens, so it is asked before the pages are.
  useEffect(() => {
    if (!covered) return;
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      useShellStore.setState({ bigLyrics: false });
      return true;
    });
    return () => back.remove();
  }, [covered]);
}
