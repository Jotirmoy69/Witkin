/** tipStore — which tip the Dynamic Island is telling, and the ones already ticked. */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { TIPS, type Tip } from '@/lib/tips';
import { useStudioStore } from '@/store/studioStore';

interface TipState {
  tip: Tip | null;
  ticked: string[];
  /** The last one told, so that one left alone waits for its next turn. */
  last: string | null;
  /** The next one not ticked yet; `all` when asked for, which goes through the ticked ones too. */
  tell: (all?: boolean) => void;
  /** Never told again. */
  tick: () => void;
  hide: () => void;
}

export const useTipStore = create<TipState>()(
  persist(
    (set, get) => ({
      tip: null,
      ticked: [],
      last: null,

      tell: (all = false) => {
        const { ticked, last } = get();
        const dark = useStudioStore.getState().settings.darkMode;
        const after = TIPS.findIndex((tip) => tip.id === last) + 1;
        const turn = [...TIPS.slice(after), ...TIPS.slice(0, after)];
        const tip = turn.find(({ id, unlessDark }) => (all || !ticked.includes(id)) && !(unlessDark && dark));
        if (tip) set({ tip, last: tip.id });
      },

      tick: () => {
        const { tip, ticked } = get();
        if (tip) set({ tip: null, ticked: ticked.includes(tip.id) ? ticked : [...ticked, tip.id] });
      },

      hide: () => set({ tip: null }),
    }),
    {
      name: 'witkin-tips',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: ({ ticked, last }) => ({ ticked, last }),
    },
  ),
);
