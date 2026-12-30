/**
 * Haptics — a small tick on the same frame as the change it confirms. Kept for
 * selections, switches and commits; plain taps stay silent.
 *
 * Builds made before expo-haptics was added have no native module, so every
 * call is a no-op there.
 */

import { requireOptionalNativeModule } from 'expo';
import { Platform } from 'react-native';

type Haptics = typeof import('expo-haptics');

const native: Haptics | null = requireOptionalNativeModule('ExpoHaptics') ? (require('expo-haptics') as Haptics) : null;

function play(android: (h: Haptics) => `${import('expo-haptics').AndroidHaptics}`, ios: (h: Haptics) => Promise<void>) {
  if (!native) return;
  const done = Platform.OS === 'android' ? native.performAndroidHapticsAsync(android(native) as never) : ios(native);
  void done.catch(() => {});
}

export const haptics = {
  /** Moving between choices: tabs, segments, a scrubber reaching an end. */
  selection: () => play(() => 'segment-tick', (h) => h.selectionAsync()),
  toggle: (on: boolean) => play(() => (on ? 'toggle-on' : 'toggle-off'), (h) => h.impactAsync(h.ImpactFeedbackStyle.Light)),
  /** A long press that opened something. */
  longPress: () => play(() => 'long-press', (h) => h.impactAsync(h.ImpactFeedbackStyle.Medium)),
  /** Something was saved, liked or added. */
  success: () => play(() => 'confirm', (h) => h.notificationAsync(h.NotificationFeedbackType.Success)),
  /** Play, pause, skip. */
  impact: () => play(() => 'context-click', (h) => h.impactAsync(h.ImpactFeedbackStyle.Light)),
};
