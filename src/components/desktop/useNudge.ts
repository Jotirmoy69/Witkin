/** useNudge — makes a button one that can ask to be remembered. Spread `ref` on a view around it and press through `press`. */

import type { LucideIcon } from 'lucide-react-native';
import { useEffect, useRef } from 'react';
import type { View } from 'react-native';

import { anchors, useNudgeStore, type NudgeId } from '@/store/nudgeStore';

export function useNudge(id: NudgeId | undefined, icon: LucideIcon | undefined, onPress: () => void) {
  const ref = useRef<View>(null);
  const latest = useRef(onPress);
  useEffect(() => {
    latest.current = onPress;
  });

  useEffect(() => {
    if (!id || !icon) return;
    const anchor = { view: ref, icon, press: () => latest.current() };
    anchors.set(id, anchor);
    return () => {
      if (anchors.get(id) !== anchor) return;
      anchors.delete(id);
      if (useNudgeStore.getState().asking === id) useNudgeStore.getState().hide();
    };
  }, [id, icon]);

  const press = () => {
    if (id) useNudgeStore.getState().use(id);
    onPress();
  };
  return { ref, press };
}
