/**
 * listeningStore — listening statistics, persisted to local storage.
 *
 * Holds the lifetime total (the Home "Time Spent Listening" card), seconds per
 * day, and time and plays per song and artist. On phones `@/player/listeningTracker`
 * feeds it; on web `useYouTubePlayer` ticks `addSeconds(1)`.
 */

import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import { addListening, NO_STATS, type SongInfo, type StatsData } from '@/lib/listeningStats';
import { savedJson } from '@/store/savedJson';

/** What keeps the account's total right when it is used on more than one device. See `@/store/statsSync`. */
export interface StatsSync {
  /** Heard here and not yet in the account's total; null before the two have first been put together. */
  unsent: StatsData | null;
  /** The part of `unsent` in a request that has had no answer: it may or may not have arrived. */
  sending: StatsData | null;
  /** Counts the requests, so one without an answer can be recognised. */
  turn: number;
  /** This install, among the account's others. */
  device: string;
  /** The saved total this device last saw: when it was written, and each device's last turn in it. */
  seenAt: string | null;
  turns: Record<string, number>;
}

export const NOT_SYNCED = { unsent: null, sending: null, seenAt: null, turns: {} } satisfies Partial<StatsSync>;

interface ListeningState extends StatsData, StatsSync {
  /** Count time actually heard, and a play when the song has earned one. */
  record: (seconds: number, plays: number, song?: SongInfo) => void;
  addSeconds: (n: number) => void;
  reset: () => void;
}

/** The statistics change every second and are long; gather them into one write. */
const WRITE_EVERY_MS = 10_000;

export const useListeningStore = create<ListeningState>()(
  persist(
    (set) => ({
      ...NO_STATS,
      ...NOT_SYNCED,
      turn: 0,
      device: Math.random().toString(36).slice(2, 10),
      record: (seconds, plays, song) => {
        if (!Number.isFinite(seconds) || seconds < 0 || (seconds === 0 && plays === 0)) return;
        set((s) => ({ ...addListening(s, seconds, plays, song), unsent: s.unsent && addListening(s.unsent, seconds, plays, song) }));
      },
      addSeconds: (n) => {
        if (!Number.isFinite(n) || n <= 0) return;
        set((s) => ({ ...addListening(s, n, 0), unsent: s.unsent && addListening(s.unsent, n, 0) }));
      },
      reset: () => set({ ...NO_STATS, ...NOT_SYNCED }),
    }),
    {
      name: 'witkin-listening',
      version: 1,
      storage: savedJson(WRITE_EVERY_MS),
      // Version 0 only had the lifetime total; keep it.
      migrate: (saved) => ({ ...NO_STATS, ...(saved as Partial<StatsData>) }) as ListeningState,
    },
  ),
);
