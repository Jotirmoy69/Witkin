/**
 * listeningStore — listening statistics, persisted to local storage.
 *
 * Holds the lifetime total (the Home "Time Spent Listening" card), seconds per
 * day, and time and plays per song and artist. On phones `@/player/listeningTracker`
 * feeds it; on web `useYouTubePlayer` ticks `addSeconds(1)`.
 */

import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import { addListening, type SongInfo, type StatsData } from '@/lib/listeningStats';
import { savedJson } from '@/store/savedJson';

interface ListeningState extends StatsData {
  /** Count time actually heard, and a play when the song has earned one. */
  record: (seconds: number, plays: number, song?: SongInfo) => void;
  addSeconds: (n: number) => void;
  reset: () => void;
}

const EMPTY: StatsData = { totalSeconds: 0, days: {}, songs: {}, artists: {}, since: null };

/** The statistics change every second and are long; gather them into one write. */
const WRITE_EVERY_MS = 10_000;

export const useListeningStore = create<ListeningState>()(
  persist(
    (set) => ({
      ...EMPTY,
      record: (seconds, plays, song) => {
        if (!Number.isFinite(seconds) || seconds < 0 || (seconds === 0 && plays === 0)) return;
        set((s) => addListening(s, seconds, plays, song));
      },
      addSeconds: (n) => {
        if (!Number.isFinite(n) || n <= 0) return;
        set((s) => addListening(s, n, 0));
      },
      reset: () => set(EMPTY),
    }),
    {
      name: 'witkin-listening',
      version: 1,
      storage: savedJson(WRITE_EVERY_MS),
      // Version 0 only had the lifetime total; keep it.
      migrate: (saved) => ({ ...EMPTY, ...(saved as Partial<StatsData>) }) as ListeningState,
    },
  ),
);
