/** nudgeStore — which of the bar's buttons go unused, and when each last asked to be remembered. */

import AsyncStorage from '@react-native-async-storage/async-storage';
import type { LucideIcon } from 'lucide-react-native';
import type { View } from 'react-native';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

/** In the order they ask. The sleep timer is only there in the full-size player, so it goes first. */
export const NUDGES = {
  sleep: 'The sleep timer stops the music after you fall asleep.',
  lyrics: 'I show the words of the song while it plays.',
  repeat: 'I play this song again, as often as you like.',
  shuffle: 'I mix up the order of your songs.',
  jam: 'I let you and your friends hear the same song together.',
} as const;
export type NudgeId = keyof typeof NUDGES;
const ORDER = Object.keys(NUDGES) as NudgeId[];

const DAY_MS = 24 * 60 * 60_000;
/** Left alone this long, a button that was used once counts as forgotten. */
const FORGOTTEN_MS = 14 * DAY_MS;
/** The same button waits this long before it asks again, and gives up after a few times. */
const AGAIN_MS = 3 * DAY_MS;
const MOST_ASKS = 3;

/** A button that is on screen now. */
export interface NudgeAnchor {
  view: React.RefObject<View | null>;
  icon: LucideIcon;
  press: () => void;
}
export const anchors = new Map<NudgeId, NudgeAnchor>();

interface NudgeState {
  /** The one asking now. */
  asking: NudgeId | null;
  used: Partial<Record<NudgeId, number>>;
  asked: Partial<Record<NudgeId, { at: number; times: number }>>;
  /** How often the app was opened since it began to count: nothing is unused on the first day. */
  opened: number;
  open: () => void;
  use: (id: NudgeId) => void;
  ask: () => void;
  hide: () => void;
}

export const useNudgeStore = create<NudgeState>()(
  persist(
    (set, get) => ({
      asking: null,
      used: {},
      asked: {},
      opened: 0,

      open: () => set((s) => ({ opened: s.opened + 1 })),

      use: (id) =>
        set((s) => {
          const { [id]: _, ...asked } = s.asked;
          return { used: { ...s.used, [id]: Date.now() }, asked, asking: s.asking === id ? null : s.asking };
        }),

      ask: () => {
        const { used, asked } = get();
        const now = Date.now();
        const id = ORDER.find((one) => {
          const before = asked[one];
          return anchors.has(one) && now - (used[one] ?? 0) > FORGOTTEN_MS && (!before || (before.times < MOST_ASKS && now - before.at > AGAIN_MS));
        });
        if (id) set({ asking: id, asked: { ...asked, [id]: { at: now, times: (asked[id]?.times ?? 0) + 1 } } });
      },

      hide: () => set({ asking: null }),
    }),
    {
      name: 'witkin-nudges',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: ({ used, asked, opened }) => ({ used, asked, opened }),
    },
  ),
);
