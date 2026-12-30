/**
 * listeningStore — listening statistics, persisted to local storage.
 *
 * Holds the lifetime total (the Home "Time Spent Listening" card), seconds per
 * day, and time and plays per song and artist. On phones `@/player/listeningTracker`
 * feeds it; on web `useYouTubePlayer` ticks `addSeconds(1)`.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist, type StateStorage } from 'zustand/middleware';

import { addListening, type SongInfo, type StatsData } from '@/lib/listeningStats';

interface ListeningState extends StatsData {
  /** Count time actually heard, and a play when the song has earned one. */
  record: (seconds: number, plays: number, song?: SongInfo) => void;
  addSeconds: (n: number) => void;
  reset: () => void;
}

const EMPTY: StatsData = { totalSeconds: 0, days: {}, songs: {}, artists: {}, since: null };

/** The statistics change every second; write them at most every five. */
const WRITE_EVERY_MS = 5000;
let pending: { name: string; value: string } | null = null;
let timer: ReturnType<typeof setTimeout> | null = null;
let writtenAt = 0;

function flush() {
  if (timer) clearTimeout(timer);
  timer = null;
  writtenAt = Date.now();
  const write = pending;
  pending = null;
  return write ? AsyncStorage.setItem(write.name, write.value) : Promise.resolve();
}

const storage: StateStorage = {
  getItem: (name) => AsyncStorage.getItem(name),
  removeItem: (name) => AsyncStorage.removeItem(name),
  setItem: (name, value) => {
    pending = { name, value };
    const wait = writtenAt + WRITE_EVERY_MS - Date.now();
    // Timers can stall in the background, so an overdue write goes out now.
    if (wait <= 0) return flush();
    timer ??= setTimeout(() => void flush(), wait);
  },
};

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
      storage: createJSONStorage(() => storage),
      // Version 0 only had the lifetime total; keep it.
      migrate: (saved) => ({ ...EMPTY, ...(saved as Partial<StatsData>) }) as ListeningState,
    },
  ),
);
