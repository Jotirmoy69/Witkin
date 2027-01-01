/** The desktop app's window filling the whole screen. Escape leaves it, as in any browser. */

import { useSyncExternalStore } from 'react';

const onChange = (changed: () => void) => {
  document.addEventListener('fullscreenchange', changed);
  return () => document.removeEventListener('fullscreenchange', changed);
};

export const useFullScreen = () => useSyncExternalStore(onChange, () => document.fullscreenElement !== null);

export function setFullScreen(on: boolean) {
  if (on === (document.fullscreenElement !== null)) return;
  // Refused only when Windows will not allow it; the lyrics stay as they are.
  void (on ? document.documentElement.requestFullscreen() : document.exitFullscreen()).catch(() => {});
}
