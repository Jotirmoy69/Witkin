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
import { persist } from 'zustand/middleware';

import { savedJson } from '@/store/savedJson';
import { useStudioStore } from '@/store/studioStore';
import { toast } from '@/store/toastStore';
import type { RepeatMode, Song } from '@/types';

const MAX_RECENTS = 12;

interface PlayerState {
  queue: Song[];
  /**
   * Autoplay reserve (Spotify "Autoplay"). Recommendations land here, NOT in
   * `queue`. Playback order is currentSong → upcoming `queue` (userQueue) →
   * `autoplayQueue`: when `queue` is exhausted its head is promoted into `queue`.
   */
  autoplayQueue: Song[];
  currentIndex: number;
  isPlaying: boolean;
  /** Current playback position in seconds. */
  position: number;
  /** Track duration in seconds (authoritative, from the player once loaded). */
  duration: number;
  shuffle: boolean;
  repeat: RepeatMode;
  /** Smart Shuffle — inject recommendations into playlist playback. */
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
  /**
   * True when a track has been requested but the player hasn't confirmed
   * playback yet. We defer setting isPlaying=true until YouTube fires its
   * 'playing' state — so on slow connections the song is fully loaded before
   * audio starts.
   */
  pendingPlay: boolean;
  /** Changes whenever the underlying YouTube player must load a track anew. */
  playbackNonce: number;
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
  /** Where to start the current song after a restore from the account. */
  resume: { id: string; seconds: number } | null;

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
  /**
   * Songs the listener queued ("Play Next" / "Add to Queue") and hasn't heard
   * yet. They sit right after the current song and win over shuffle.
   */
  queuedIds: string[];
  /** Songs already queued in the native player, so shuffle keeps to its picks. */
  upNextIds: string[];
  /** The native player moved to this song by itself; follow it without reloading. */
  arrive: (songId: string, playing: boolean) => void;
  /** Append recommended songs to the tail (autoplay). De-duped; never touches currentIndex/position. */
  appendToQueue: (songs: Song[]) => void;
  /** Put a whole list behind everything else. Gives how many songs were not waiting yet. */
  queueAll: (songs: Song[]) => number;
  /** Replace what comes after the current song, without interrupting it. */
  setUpcoming: (songs: Song[]) => void;
  /** Append recommendations to the autoplay reserve. De-duped vs queue ∪ autoplayQueue ∪ recents. */
  appendToAutoplayQueue: (songs: Song[]) => void;
  /** Remove a song from the autoplay reserve. */
  removeFromAutoplayQueue: (songId: string) => void;
  removeFromQueue: (songId: string) => void;
  clearQueue: () => void;
  /** Drop everything that is still to come; the current song plays on. */
  clearUpcoming: () => void;
  reorderQueue: (fromIndex: number, toIndex: number) => void;
  /**
   * Put a coming song at place `to` among those after the current one. With `andAutoplay`
   * the reserve counts as the end of that list; what is dragged into the queue joins it.
   */
  moveUpcoming: (songId: string, to: number, andAutoplay?: boolean) => void;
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
  /** Called by the player when it begins playing — clears pendingPlay. */
  confirmPlay: () => void;

  /** Called by the player when a track reaches its end. */
  handleTrackEnd: () => void;
}

/** The queued songs still waiting, in the order they sit in the queue. */
function waiting(queue: Song[], queuedIds: string[], currentIndex: number): Song[] {
  return queue.filter((song, i) => i !== currentIndex && queuedIds.includes(song.id));
}

/** A replaced queue keeps what was queued only when it is the same list, ahead of the new song. */
function stillQueued(state: { queue: Song[]; queuedIds: string[] }, next: Song[], index: number): string[] {
  const same = next.length === state.queue.length && next.every((song, i) => song.id === state.queue[i].id);
  return same ? state.queuedIds.filter((id) => next.findIndex((song) => song.id === id) > index) : [];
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

/** The songs that follow the current one, in the order `advance` will play them. */
export function planUpcoming(state: PlayerState, count: number): Song[] {
  const { queue, autoplayQueue, currentIndex, shuffle, repeat, queuedIds, upNextIds } = state;
  const current = queue[currentIndex];
  if (!current) return [];

  const plan: Song[] = [];
  const used = new Set([current.id]);
  let index = currentIndex;
  const take = (song: Song) => {
    used.add(song.id);
    plan.push(song);
    index = queue.indexOf(song);
  };

  for (const song of waiting(queue, queuedIds, currentIndex)) {
    if (plan.length >= count) break;
    take(song);
  }

  while (plan.length < count) {
    if (shuffle) {
      const kept = upNextIds.map((id) => queue.find((s) => s.id === id)).find((s) => s && !used.has(s.id));
      const unused = queue.filter((s) => !used.has(s.id));
      const song = kept ?? unused[Math.floor(Math.random() * unused.length)];
      if (!song) break;
      take(song);
      continue;
    }
    let nextIndex = index + 1;
    if (nextIndex >= queue.length && repeat === 'all') nextIndex = 0;
    const song = queue[nextIndex];
    if (!song || used.has(song.id)) break;
    take(song);
  }

  if (!shuffle && repeat === 'off' && useStudioStore.getState().settings.autoplay) {
    for (const song of autoplayQueue) {
      if (plan.length >= count) break;
      if (!used.has(song.id)) plan.push(song);
    }
  }
  return plan;
}

/**
 * True when linear playback has reached the end of `queue` with nothing more to
 * play from it. `repeat` ('all' loops, 'one' repeats) and `shuffle` (keeps
 * picking) never exhaust — only off-repeat linear playback at the last index.
 */
function isExhausted(index: number, length: number, shuffle: boolean, repeat: RepeatMode): boolean {
  if (repeat !== 'off') return false;
  if (shuffle) return false;
  return index >= length - 1;
}

export const usePlayerStore = create<PlayerState>()(
  persist(
    (set, get) => ({
  queue: [],
  autoplayQueue: [],
  currentIndex: -1,
  isPlaying: false,
  position: 0,
  duration: 0,
  shuffle: false,
  repeat: 'off',
  smartShuffle: false,
  queueEpoch: 0,
  isBuffering: false,
  pendingPlay: false,
  playbackNonce: 0,
  volume: 100,
  playbackRate: 1,
  recentlyPlayed: [],
  savedQueue: [],
  savedIndex: -1,
  savedPosition: 0,
  seekToken: 0,
  seekTarget: 0,
  resume: null,
  queuedIds: [],
  upNextIds: [],

  arrive: (songId, playing) =>
    set((state) => {
      let { queue, autoplayQueue } = state;
      let index = queue.findIndex((s) => s.id === songId);
      if (index < 0) {
        const reserved = autoplayQueue.find((s) => s.id === songId);
        if (!reserved) return state;
        queue = [...queue, reserved];
        autoplayQueue = autoplayQueue.filter((s) => s.id !== songId);
        index = queue.length - 1;
      }
      const song = queue[index];
      return {
        queue,
        autoplayQueue,
        currentIndex: index,
        position: 0,
        duration: song.durationSeconds ?? 0,
        isPlaying: playing,
        pendingPlay: false,
        isBuffering: false,
        queuedIds: state.queuedIds.filter((id) => id !== songId),
        upNextIds: state.upNextIds.filter((id) => id !== songId),
        recentlyPlayed: pushRecent(state.recentlyPlayed, song),
      };
    }),

  currentSong: () => {
    const { queue, currentIndex } = get();
    return currentIndex >= 0 && currentIndex < queue.length ? queue[currentIndex] : null;
  },

  playSong: (song, queue) => {
    const nextQueue = queue && queue.length > 0 ? queue : [song];
    const index = Math.max(0, nextQueue.findIndex((s) => s.id === song.id));
    set((state) => ({
      queue: nextQueue,
      autoplayQueue: [],
      queuedIds: stillQueued(state, nextQueue, index),
      currentIndex: index,
      isPlaying: false,
      pendingPlay: true,
      position: 0,
      duration: song.durationSeconds ?? 0,
      isBuffering: true,
      playbackNonce: state.playbackNonce + 1,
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
      autoplayQueue: [],
      queuedIds: stillQueued(state, queue, index),
      currentIndex: index,
      isPlaying: false,
      pendingPlay: true,
      position: 0,
      duration: song.durationSeconds ?? 0,
      isBuffering: true,
      playbackNonce: state.playbackNonce + 1,
      queueEpoch: state.queueEpoch + 1,
      recentlyPlayed: pushRecent(state.recentlyPlayed, song),
    }));
  },

  togglePlay: () => {
    if (get().currentIndex < 0) return;
    const { pendingPlay, isPlaying } = get();
    if (pendingPlay || isPlaying) {
      // User wants to pause — cancel any pending load AND stop playback.
      set({ pendingPlay: false, isPlaying: false, isBuffering: false });
    } else {
      // User wants to resume. Keep `isPlaying` false until the embedded
      // player confirms the audio has actually begun.
      set({ isPlaying: false, pendingPlay: true, isBuffering: true });
    }
  },

  setIsPlaying: (value) => set({ isPlaying: value }),

  next: () => advance(get, set, false),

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
      queuedIds: state.queuedIds.filter((id) => id !== song.id),
      currentIndex: prevIndex,
      isPlaying: false,
      pendingPlay: true,
      position: 0,
      duration: song.durationSeconds ?? 0,
      isBuffering: true,
      playbackNonce: state.playbackNonce + 1,
      recentlyPlayed: pushRecent(state.recentlyPlayed, song),
    }));
  },

  addToQueue: (song, playNext = false) => {
    const { queue, currentIndex } = get();
    // Nothing to queue behind, so play it.
    if (currentIndex < 0) return get().playSong(song);

    const existingIndex = queue.findIndex((item) => item.id === song.id);
    if (existingIndex === currentIndex) return;

    // A song that is already queued moves to its new place.
    const nextQueue = queue.filter((item) => item.id !== song.id);
    const current = existingIndex >= 0 && existingIndex < currentIndex ? currentIndex - 1 : currentIndex;
    // "Play Next" goes in front; "Add to Queue" goes behind what is already queued.
    const queuedIds = get().queuedIds.filter((id) => id !== song.id);
    let at = current + 1;
    if (!playNext) {
      nextQueue.forEach((item, i) => {
        if (i > current && queuedIds.includes(item.id)) at = i + 1;
      });
    }
    nextQueue.splice(at, 0, song);
    set({ queue: nextQueue, currentIndex: current, queuedIds: [...queuedIds, song.id] });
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

  queueAll: (songs) => {
    const { queue, currentIndex, playQueue } = get();
    const seen = new Set(queue.slice(Math.max(0, currentIndex)).map((s) => s.id));
    const added = songs.filter((s) => !seen.has(s.id) && !!seen.add(s.id));
    if (added.length === 0) return 0;
    if (currentIndex < 0) {
      playQueue(added, 0);
      return added.length;
    }
    // One that was played already comes round again.
    const again = new Set(added.map((s) => s.id));
    const past = queue.slice(0, currentIndex).filter((s) => !again.has(s.id));
    set({ queue: [...past, ...queue.slice(currentIndex), ...added], currentIndex: past.length });
    return added.length;
  },

  setUpcoming: (songs) => {
    set((state) => {
      if (state.currentIndex < 0) return state;
      const head = state.queue.slice(0, state.currentIndex + 1);
      const seen = new Set(head.map((s) => s.id));
      // Songs the listener queued stay first.
      const picked = state.queue.slice(state.currentIndex + 1).filter((s) => state.queuedIds.includes(s.id));
      const rest = [...picked, ...songs].filter((s) => !seen.has(s.id) && !!seen.add(s.id));
      return { queue: [...head, ...rest], autoplayQueue: [] };
    });
  },

  appendToAutoplayQueue: (songs) => {
    if (songs.length === 0) return;
    set((state) => {
      // Exclude anything already played, in the main queue, or already reserved (req 8).
      const existing = new Set<string>([
        ...state.queue.map((s) => s.id),
        ...state.autoplayQueue.map((s) => s.id),
        ...state.recentlyPlayed.map((s) => s.id),
      ]);
      const deduped: Song[] = [];
      for (const s of songs) {
        if (existing.has(s.id)) continue;
        existing.add(s.id);
        deduped.push(s);
      }
      if (deduped.length === 0) return state;
      return { autoplayQueue: [...state.autoplayQueue, ...deduped] };
    });
  },

  removeFromAutoplayQueue: (songId) =>
    set((state) => ({ autoplayQueue: state.autoplayQueue.filter((s) => s.id !== songId) })),

  removeFromQueue: (songId) => {
    const { queue, currentIndex } = get();
    const index = queue.findIndex((song) => song.id === songId);
    if (index < 0) return;

    const nextQueue = queue.filter((song) => song.id !== songId);
    set((state) => ({ queuedIds: state.queuedIds.filter((id) => id !== songId) }));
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
      autoplayQueue: [],
      queuedIds: [],
      currentIndex: -1,
      isPlaying: false,
      position: 0,
      duration: 0,
      queueEpoch: state.queueEpoch + 1,
    })),

  clearUpcoming: () =>
    set((state) => ({ queue: state.queue.slice(0, state.currentIndex + 1), autoplayQueue: [], queuedIds: [], upNextIds: [] })),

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

  moveUpcoming: (songId, to, andAutoplay = false) =>
    set((state) => {
      const head = state.queue.slice(0, state.currentIndex + 1);
      const queued = state.queue.length - head.length;
      const own = new Set(state.queue.slice(head.length).map((s) => s.id));
      const reserve = andAutoplay ? state.autoplayQueue.filter((s) => !own.has(s.id)) : [];
      const all = [...state.queue.slice(head.length), ...reserve];
      const from = all.findIndex((s) => s.id === songId);
      const place = Math.max(0, Math.min(to, all.length - 1));
      if (from < 0 || from === place) return state;
      const [song] = all.splice(from, 1);
      all.splice(place, 0, song);
      // Within the reserve nothing joins the queue; otherwise all up to the moved song does.
      const ends = from >= queued && place >= queued ? queued : Math.max(queued + (from >= queued ? 1 : 0), from < queued ? place + 1 : 0);
      const coming = all.slice(0, ends);
      const autoplayQueue = andAutoplay ? all.slice(ends) : state.autoplayQueue;
      if (ends === queued && from >= queued) return { autoplayQueue };
      // Queued songs play first, and shuffle picks at random. Everything up to the last
      // song put somewhere by hand counts as queued, so the order on screen is what plays.
      const lastQueued = coming.findLastIndex((s) => state.queuedIds.includes(s.id));
      const byHand = Math.max(lastQueued, state.shuffle ? place : -1);
      return { queue: [...head, ...coming], autoplayQueue, queuedIds: coming.slice(0, byHand + 1).map((s) => s.id) };
    }),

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
      autoplayQueue: [],
      queuedIds: [],
      currentIndex: index,
      isPlaying: false,
      pendingPlay: true,
      position: savedPosition,
      duration: savedQueue[index]?.durationSeconds ?? 0,
      isBuffering: true,
      playbackNonce: state.playbackNonce + 1,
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

  cycleRepeat: () => {
    const repeat = get().repeat === 'off' ? 'one' : get().repeat === 'one' ? 'all' : 'off';
    set({ repeat });
    // The two icons look much alike, so say which one is on.
    toast.info(repeat === 'one' ? 'Repeating this song' : repeat === 'all' ? 'Repeating the whole queue' : 'Repeat off');
  },

  setBuffering: (value) => set({ isBuffering: value }),

  setVolume: (value) => set({ volume: Math.min(100, Math.max(0, Math.round(value))) }),

  confirmPlay: () => {
    if (get().pendingPlay) {
      set({ isPlaying: true, pendingPlay: false, isBuffering: false });
    }
  },

  handleTrackEnd: () => advance(get, set, true),
    }),
    {
      name: 'witkin-player',
      // The position ticks all the time and is not saved; a tap on a song should not wait for a long queue to be written.
      storage: savedJson(1000),
      partialize: (state) => ({
        queue: state.queue,
        autoplayQueue: state.autoplayQueue,
        queuedIds: state.queuedIds,
        currentIndex: state.currentIndex,
        shuffle: state.shuffle,
        repeat: state.repeat,
        smartShuffle: state.smartShuffle,
        volume: state.volume,
        playbackRate: state.playbackRate,
        recentlyPlayed: state.recentlyPlayed,
        savedQueue: state.savedQueue,
        savedIndex: state.savedIndex,
        savedPosition: state.savedPosition,
        resume: state.resume,
      }),
      merge: (persisted, current) => {
        const saved = persisted as Partial<PlayerState> | undefined;
        const queue = Array.isArray(saved?.queue) ? saved.queue : current.queue;
        const currentIndex = typeof saved?.currentIndex === 'number'
          ? Math.min(Math.max(saved.currentIndex, -1), Math.max(queue.length - 1, -1))
          : current.currentIndex;
        return {
          ...current,
          ...saved,
          queue,
          currentIndex,
          isPlaying: false,
          pendingPlay: false,
  playbackNonce: 0,
          isBuffering: false,
          position: 0,
          duration: 0,
        };
      },
    },
  ),
);

/* -------------------------------------------------------------------------- */
/* Advance — shared by manual next() and auto handleTrackEnd()                 */
/* -------------------------------------------------------------------------- */

type Get = () => PlayerState;
type Set = (partial: Partial<PlayerState> | ((state: PlayerState) => Partial<PlayerState>)) => void;

/**
 * Move to the next track. Within `queue`, honours shuffle/repeat via
 * `computeNextIndex`. When `queue` is exhausted and Autoplay is enabled, promote
 * the head of `autoplayQueue` into `queue` so playback never stops (req 5/7).
 *
 * `isAutoAdvance` distinguishes a track ending (true: repeat-one restarts, and
 * a dead-end stops playback) from a manual skip (false: dead-end is a no-op).
 */
function advance(get: Get, set: Set, isAutoAdvance: boolean): void {
  const { currentIndex, queue, autoplayQueue, shuffle, repeat } = get();
  if (queue.length === 0) return;

  const goTo = (index: number, source: Song[]) => {
    const song = source[index];
    set((state) => ({
      queuedIds: state.queuedIds.filter((id) => id !== song.id),
      currentIndex: index,
      isPlaying: false,
      pendingPlay: true,
      position: 0,
      duration: song.durationSeconds ?? 0,
      isBuffering: true,
      playbackNonce: state.playbackNonce + 1,
      recentlyPlayed: pushRecent(state.recentlyPlayed, song),
    }));
  };

  const [queued] = waiting(queue, get().queuedIds, currentIndex);
  if (queued && !(isAutoAdvance && repeat === 'one')) {
    goTo(queue.indexOf(queued), queue);
    return;
  }

  // Go to the song that is already queued in the native player: it is the
  // shuffle pick, and it skips any song that could not be fetched.
  if (!(isAutoAdvance && repeat === 'one')) {
    const planned = queue.findIndex((song) => song.id === get().upNextIds[0]);
    if (planned >= 0 && planned !== currentIndex) {
      goTo(planned, queue);
      return;
    }
  }

  if (isExhausted(currentIndex, queue.length, shuffle, repeat)) {
    const autoplayOn = useStudioStore.getState().settings.autoplay;
    if (autoplayOn && autoplayQueue.length > 0) {
      // Promote the head of the reserve into the main queue and play it.
      const [head, ...rest] = autoplayQueue;
      const nextQueue = [...queue, head];
      set((state) => ({
        queue: nextQueue,
        autoplayQueue: rest,
        currentIndex: nextQueue.length - 1,
        isPlaying: false,
        pendingPlay: true,
        position: 0,
        duration: head.durationSeconds ?? 0,
        isBuffering: true,
      playbackNonce: state.playbackNonce + 1,
        recentlyPlayed: pushRecent(state.recentlyPlayed, head),
      }));
      return;
    }
    if (isAutoAdvance) set({ isPlaying: false, pendingPlay: false, position: 0 });
    return;
  }

  const nextIndex = computeNextIndex(currentIndex, queue.length, shuffle, repeat, isAutoAdvance);
  if (nextIndex < 0) {
    if (isAutoAdvance) set({ isPlaying: false, position: 0 });
    return;
  }
  if (nextIndex === currentIndex) {
    // repeat-one or single-track shuffle: restart in place (auto-advance only).
    if (isAutoAdvance) {
      set((state) => ({ position: 0, isPlaying: true, seekToken: state.seekToken + 1, seekTarget: 0 }));
    }
    return;
  }
  goTo(nextIndex, queue);
}
