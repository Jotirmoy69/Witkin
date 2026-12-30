/**
 * sleepStore — the sleep timer.
 *
 * The countdown and the "end of this song" boundary both run inside the native
 * player, so they work with the screen off and JavaScript idle. JavaScript only
 * counts songs for "after N songs", and hands the last one to the native player.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import TrackPlayer, { Event, PlaybackState } from '@rntp/player';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { usePlayerStore } from '@/store/playerStore';

/** Volume eases down over the last seconds of a countdown. */
const FADE_SECONDS = 10;

interface SleepState {
  /** When the countdown ends (ms since epoch). */
  endsAt: number | null;
  /** Songs still to finish, counting the current one. */
  songs: number | null;
  /** The option chosen, for highlighting. */
  picked: string | null;
  startMinutes: (minutes: number) => void;
  startSongs: (count: number) => void;
  cancel: () => void;
}

const idle = { endsAt: null, songs: null, picked: null };

export const useSleepStore = create<SleepState>()(
  persist(
    (set) => ({
      ...idle,
      startMinutes: (minutes) => {
        TrackPlayer.cancelSleepTimer();
        TrackPlayer.sleepAfterTime(minutes * 60, { fadeOutSeconds: FADE_SECONDS });
        set({ endsAt: Date.now() + minutes * 60_000, songs: null, picked: `m${minutes}` });
      },
      startSongs: (count) => {
        TrackPlayer.cancelSleepTimer();
        set({ endsAt: null, songs: count, picked: `s${count}` });
        if (count === 1) armEndOfSong();
      },
      cancel: () => {
        TrackPlayer.cancelSleepTimer();
        set(idle);
      },
    }),
    {
      name: 'witkin-sleep',
      storage: createJSONStorage(() => AsyncStorage),
      // A song count means nothing after a restart; a deadline still does.
      partialize: (state) => (state.endsAt ? { endsAt: state.endsAt, picked: state.picked } : {}),
    },
  ),
);

/** Ask the native player to pause when the current song ends. */
function armEndOfSong() {
  const active = TrackPlayer.getActiveMediaItemIndex();
  if (active === null) return;
  // The boundary is an index, so the current song has to be first, where the
  // engine keeps it. Otherwise removing played songs would shift it.
  if (active > 0) TrackPlayer.removeMediaItems(0, active);
  TrackPlayer.sleepAfterMediaItemAtIndex(0);
}

function stopPlayback() {
  TrackPlayer.pause();
  usePlayerStore.setState({ isPlaying: false, pendingPlay: false, isBuffering: false });
}

function songFinished() {
  const { songs } = useSleepStore.getState();
  if (songs === null) return;
  if (songs <= 1) {
    useSleepStore.getState().cancel();
    stopPlayback();
    return;
  }
  useSleepStore.setState({ songs: songs - 1 });
  if (songs === 2) armEndOfSong();
}

/** The deadline survives a restart of the app; the native timer may not. */
function restore() {
  const { endsAt, startSongs, cancel } = useSleepStore.getState();
  const left = endsAt ? (endsAt - Date.now()) / 1000 : 0;
  if (left >= 1) {
    TrackPlayer.sleepAfterTime(Math.round(left), { fadeOutSeconds: FADE_SECONDS });
  } else if (useSleepStore.getState().songs !== null) {
    startSongs(useSleepStore.getState().songs!);
  } else {
    cancel();
  }
}

/**
 * Called once by the player engine, after it has added its own listeners: these
 * must run after the engine has followed a song change, so a stop is final.
 */
export function startSleepTimer() {
  /** The native boundary fired; the song change that set it off is still to come. */
  let boundary = false;

  TrackPlayer.addEventListener(Event.SleepTimerTriggered, ({ type }) => {
    boundary = type === 'mediaItem';
    useSleepStore.setState(idle);
    stopPlayback();
  });
  TrackPlayer.addEventListener(Event.MediaItemTransition, ({ reason }) => {
    if (boundary) {
      boundary = false;
      stopPlayback();
    } else if (reason === 'auto' || reason === 'repeat') {
      songFinished();
    } else if (useSleepStore.getState().songs === 1) {
      armEndOfSong();
    }
  });
  // The last song of the queue ends without a transition.
  TrackPlayer.addEventListener(Event.PlaybackStateChanged, ({ state }) => {
    if (state === PlaybackState.Ended) songFinished();
  });

  if (useSleepStore.persist.hasHydrated()) restore();
  else useSleepStore.persist.onFinishHydration(restore);
}
