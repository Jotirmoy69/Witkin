/**
 * playerStore — the playback brain.
 *
 * Holds the queue, the current track, transport state (playing / position /
 * duration), shuffle + repeat modes, and a "recently played" history. A single
 * hidden <YoutubePlayer> (mounted by PlayerHost) subscribes to this store and
 * reflects its commands.
 *
 * `seekToken` is a monotonically-increasing nonce: bumping it tells PlayerHost
 * to seek to `seekTarget`. This decouples "intent to seek" from the imperative
 * player ref.
 */

import { create } from 'zustand';

import type { RepeatMode, Song } from '@/types';

const MAX_RECENTS = 12;

interface PlayerState {
  queue: Song[];
  currentIndex: number;
  isPlaying: boolean;
  /** Current playback position in seconds. */
  position: number;
  /** Track duration in seconds (authoritative, from the player once loaded). */
  duration: number;
  shuffle: boolean;
  repeat: RepeatMode;
  /** Smart Shuffle — inject recommendations into playlist/liked playback. */
  smartShuffle: boolean;
  /**
   * Monotonic counter bumped whenever the queue is *replaced* (playSong,
   * playQueue, clearQueue, restoreQueueSnapshot). Async recommendation fetches
   * capture it at start and drop their result if it changed — prevents an
   * autoplay append from landing in a queue the user has since swapped out.
   */
  queueEpoch: number;
  /** True while the player is buffering / loading a track. */
  isBuffering: boolean;
  /** Output volume 0–100. */
  volume: number;
  /** Current playback rate. Stored for UI and future player wiring. */
  playbackRate: number;
  recentlyPlayed: Song[];
  /** Saved queue snapshot for quick restore. */
  savedQueue: Song[];
  savedIndex: number;
  savedPosition: number;
  /** Seek nonce — bump to request a seek. */
  seekToken: number;
  /** Target position (seconds) for the pending seek. */
  seekTarget: number;

  // Derived helper
  currentSong: () => Song | null;

  // Transport
  playSong: (song: Song, queue?: Song[]) => void;
  playQueue: (queue: Song[], startIndex: number) => void;
  togglePlay: () => void;
  setIsPlaying: (value: boolean) => void;
  next: () => void;
  previous: () => void;
  addToQueue: (song: Song, playNext?: boolean) => void;
  /** Append recommended songs to the tail (autoplay). De-duped; never touches currentIndex/position. */
  appendToQueue: (songs: Song[]) => void;
  removeFromQueue: (songId: string) => void;
  clearQueue: () => void;
  reorderQueue: (fromIndex: number, toIndex: number) => void;
  saveQueueSnapshot: () => void;
  restoreQueueSnapshot: () => void;

  // Position
  setPosition: (seconds: number) => void;
  setDuration: (seconds: number) => void;
  seekTo: (seconds: number) => void;
  setPlaybackRate: (rate: number) => void;

  // Modes
  toggleShuffle: () => void;
  toggleSmartShuffle: () => void;
  cycleRepeat: () => void;
  setBuffering: (value: boolean) => void;
  setVolume: (value: number) => void;

  /** Called by the player when a track reaches its end. */
  handleTrackEnd: () => void;
}

function pushRecent(list: Song[], song: Song): Song[] {
  const deduped = list.filter((s) => s.id !== song.id);
  return [song, ...deduped].slice(0, MAX_RECENTS);
}

/** Pick the next index honouring shuffle + repeat. Returns -1 to stop. */
function computeNextIndex(
  index: number,
  length: number,
  shuffle: boolean,
  repeat: RepeatMode,
  isAutoAdvance: boolean,
): number {
  if (length === 0) return -1;
  if (repeat === 'one' && isAutoAdvance) return index;

  if (shuffle) {
    if (length === 1) return repeat === 'off' && isAutoAdvance ? -1 : index;
    // Deterministic-free random pick that avoids repeating the current track.
    let candidate = index;
    while (candidate === index) {
      candidate = Math.floor(Math.random() * length);
    }
    return candidate;
  }

  const linearNext = index + 1;
  if (linearNext >= length) {
    return repeat === 'all' ? 0 : isAutoAdvance ? -1 : index;
  }
  return linearNext;
}

export const usePlayerStore = create<PlayerState>((set, get) => ({
  queue: [],
  currentIndex: -1,
  isPlaying: false,
  position: 0,
  duration: 0,
  shuffle: false,
  repeat: 'off',
  smartShuffle: false,
  queueEpoch: 0,
  isBuffering: false,
  volume: 100,
  playbackRate: 1,
  recentlyPlayed: [],
  savedQueue: [],
  savedIndex: -1,
  savedPosition: 0,
  seekToken: 0,
  seekTarget: 0,

  currentSong: () => {
    const { queue, currentIndex } = get();
    return currentIndex >= 0 && currentIndex < queue.length ? queue[currentIndex] : null;
  },

  playSong: (song, queue) => {
    const nextQueue = queue && queue.length > 0 ? queue : [song];
    const index = Math.max(0, nextQueue.findIndex((s) => s.id === song.id));
    set((state) => ({
      queue: nextQueue,
      currentIndex: index,
      isPlaying: true,
      position: 0,
      duration: song.durationSeconds ?? 0,
      isBuffering: true,
      queueEpoch: state.queueEpoch + 1,
      recentlyPlayed: pushRecent(state.recentlyPlayed, song),
    }));
  },

  playQueue: (queue, startIndex) => {
    if (queue.length === 0) return;
    const index = Math.min(Math.max(0, startIndex), queue.length - 1);
    const song = queue[index];
    set((state) => ({
      queue,
      currentIndex: index,
      isPlaying: true,
      position: 0,
      duration: song.durationSeconds ?? 0,
      isBuffering: true,
      queueEpoch: state.queueEpoch + 1,
      recentlyPlayed: pushRecent(state.recentlyPlayed, song),
    }));
  },

  togglePlay: () => {
    if (get().currentIndex < 0) return;
    set((state) => ({ isPlaying: !state.isPlaying }));
  },

  setIsPlaying: (value) => set({ isPlaying: value }),

  next: () => {
    const { currentIndex, queue, shuffle, repeat } = get();
    if (queue.length === 0) return;
    const nextIndex = computeNextIndex(currentIndex, queue.length, shuffle, repeat, false);
    if (nextIndex < 0) return;
    const song = queue[nextIndex];
    set((state) => ({
      currentIndex: nextIndex,
      isPlaying: true,
      position: 0,
      duration: song.durationSeconds ?? 0,
      isBuffering: true,
      recentlyPlayed: pushRecent(state.recentlyPlayed, song),
    }));
  },

  previous: () => {
    const { currentIndex, queue, position } = get();
    if (queue.length === 0) return;
    // Restart the track if we're more than 3s in — standard player behaviour.
    if (position > 3) {
      get().seekTo(0);
      return;
    }
    const prevIndex = currentIndex - 1 < 0 ? queue.length - 1 : currentIndex - 1;
    const song = queue[prevIndex];
    set((state) => ({
      currentIndex: prevIndex,
      isPlaying: true,
      position: 0,
      duration: song.durationSeconds ?? 0,
      isBuffering: true,
      recentlyPlayed: pushRecent(state.recentlyPlayed, song),
    }));
  },

  addToQueue: (song, playNext = false) => {
    const { queue, currentIndex } = get();
    const existingIndex = queue.findIndex((item) => item.id === song.id);
    if (existingIndex >= 0) return;

    const insertionIndex = playNext && currentIndex >= 0 ? Math.min(currentIndex + 1, queue.length) : queue.length;
    set((state) => {
      const nextQueue = [...state.queue];
      nextQueue.splice(insertionIndex, 0, song);
      return { queue: nextQueue };
    });
  },

  appendToQueue: (songs) => {
    if (songs.length === 0) return;
    set((state) => {
      const existing = new Set(state.queue.map((s) => s.id));
      const deduped: Song[] = [];
      for (const s of songs) {
        if (existing.has(s.id)) continue;
        existing.add(s.id);
        deduped.push(s);
      }
      if (deduped.length === 0) return state;
      return { queue: [...state.queue, ...deduped] };
    });
  },

  removeFromQueue: (songId) => {
    const { queue, currentIndex } = get();
    const index = queue.findIndex((song) => song.id === songId);
    if (index < 0) return;

    const nextQueue = queue.filter((song) => song.id !== songId);
    if (nextQueue.length === 0) {
      set({
        queue: [],
        currentIndex: -1,
        isPlaying: false,
        position: 0,
        duration: 0,
      });
      return;
    }

    const adjustedIndex = index < currentIndex ? currentIndex - 1 : index === currentIndex ? Math.min(currentIndex, nextQueue.length - 1) : currentIndex;
    set({
      queue: nextQueue,
      currentIndex: Math.max(0, adjustedIndex),
      position: index === currentIndex ? 0 : get().position,
    });
  },

  clearQueue: () =>
    set((state) => ({
      queue: [],
      currentIndex: -1,
      isPlaying: false,
      position: 0,
      duration: 0,
      queueEpoch: state.queueEpoch + 1,
    })),

  reorderQueue: (fromIndex, toIndex) => {
    const { queue, currentIndex } = get();
    if (
      fromIndex < 0 ||
      fromIndex >= queue.length ||
      toIndex < 0 ||
      toIndex >= queue.length ||
      fromIndex === toIndex
    ) {
      return;
    }

    const nextQueue = [...queue];
    const [song] = nextQueue.splice(fromIndex, 1);
    nextQueue.splice(toIndex, 0, song);

    let nextIndex = currentIndex;
    if (currentIndex === fromIndex) {
      nextIndex = toIndex;
    } else if (fromIndex < currentIndex && toIndex >= currentIndex) {
      nextIndex -= 1;
    } else if (fromIndex > currentIndex && toIndex <= currentIndex) {
      nextIndex += 1;
    }

    set({
      queue: nextQueue,
      currentIndex: Math.max(0, Math.min(nextIndex, nextQueue.length - 1)),
    });
  },

  saveQueueSnapshot: () => {
    const { queue, currentIndex, position } = get();
    set({
      savedQueue: queue,
      savedIndex: currentIndex,
      savedPosition: position,
    });
  },

  restoreQueueSnapshot: () => {
    const { savedQueue, savedIndex, savedPosition } = get();
    if (savedQueue.length === 0 || savedIndex < 0) return;
    const index = Math.min(savedIndex, savedQueue.length - 1);
    set((state) => ({
      queue: savedQueue,
      currentIndex: index,
      isPlaying: true,
      position: savedPosition,
      duration: savedQueue[index]?.durationSeconds ?? 0,
      isBuffering: true,
      seekTarget: savedPosition,
      seekToken: state.seekToken + 1,
      queueEpoch: state.queueEpoch + 1,
    }));
  },

  setPosition: (seconds) => set({ position: seconds }),
  setDuration: (seconds) => set({ duration: seconds }),
  setPlaybackRate: (rate) => set({ playbackRate: Math.min(2, Math.max(0.5, rate)) }),

  seekTo: (seconds) =>
    set((state) => ({
      position: seconds,
      seekTarget: seconds,
      seekToken: state.seekToken + 1,
    })),

  toggleShuffle: () => set((state) => ({ shuffle: !state.shuffle })),

  toggleSmartShuffle: () => set((state) => ({ smartShuffle: !state.smartShuffle })),

  cycleRepeat: () =>
    set((state) => ({
      repeat: state.repeat === 'off' ? 'all' : state.repeat === 'all' ? 'one' : 'off',
    })),

  setBuffering: (value) => set({ isBuffering: value }),

  setVolume: (value) => set({ volume: Math.min(100, Math.max(0, Math.round(value))) }),

  handleTrackEnd: () => {
    const { currentIndex, queue, shuffle, repeat } = get();
    if (queue.length === 0) return;
    const nextIndex = computeNextIndex(currentIndex, queue.length, shuffle, repeat, true);
    if (nextIndex < 0) {
      set({ isPlaying: false, position: 0 });
      return;
    }
    if (nextIndex === currentIndex) {
      // repeat-one (or single-track shuffle): restart in place.
      set((state) => ({ position: 0, isPlaying: true, seekToken: state.seekToken + 1, seekTarget: 0 }));
      return;
    }
    const song = queue[nextIndex];
    set((state) => ({
      currentIndex: nextIndex,
      isPlaying: true,
      position: 0,
      duration: song.durationSeconds ?? 0,
      isBuffering: true,
      recentlyPlayed: pushRecent(state.recentlyPlayed, song),
    }));
  },
}));
