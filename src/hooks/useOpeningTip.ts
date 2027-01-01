/** useOpeningTip — tells one tip shortly after the app opens, and puts it away if it is left alone. */

import { useEffect } from 'react';

import { isDesktop } from '@/desktop/bridge';
import { useTipStore } from '@/store/tipStore';

/** Once the first page has settled, and what waits for that has had its turn. */
const TELL_AFTER_MS = 6500;
/** Shorter in the desktop app, where it lies over the search box. */
const HIDE_AFTER_MS = isDesktop ? 8000 : 12_000;

/** One each time the app is opened, however often the screen is drawn again. */
let told = false;

export function useOpeningTip(ready: boolean) {
  useEffect(() => {
    if (!ready || told) return;
    const timer = setTimeout(() => {
      // Still reading the ticks: better no tip than one already ticked.
      if (!useTipStore.persist.hasHydrated()) return;
      told = true;
      useTipStore.getState().tell();
    }, TELL_AFTER_MS);
    return () => clearTimeout(timer);
  }, [ready]);
}

/** Runs while a tip is on screen, so time spent behind something else does not count. */
export function useTipTimeout(held: boolean) {
  const hide = useTipStore((s) => s.hide);
  useEffect(() => {
    if (held) return;
    const timer = setTimeout(hide, HIDE_AFTER_MS);
    return () => clearTimeout(timer);
  }, [held, hide]);
}
