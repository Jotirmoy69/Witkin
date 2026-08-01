/**
 * listeningStore — cumulative "time spent listening", persisted to local storage.
 *
 * `useYouTubePlayer` ticks `addSeconds(1)` once per second while a track is
 * playing; the Home "Time Spent Listening" stat card reads `totalSeconds`. The
 * value survives app restarts via AsyncStorage.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

interface ListeningState {
  /** Lifetime seconds of playback. */
  totalSeconds: number;
  addSeconds: (n: number) => void;
  reset: () => void;
}

export const useListeningStore = create<ListeningState>()(
  persist(
    (set) => ({
      totalSeconds: 0,
      addSeconds: (n) => {
        if (!Number.isFinite(n) || n <= 0) return;
        set((s) => ({ totalSeconds: s.totalSeconds + n }));
      },
      reset: () => set({ totalSeconds: 0 }),
    }),
    {
      name: 'witkin-listening',
      storage: createJSONStorage(() => AsyncStorage),
    },
  ),
);
